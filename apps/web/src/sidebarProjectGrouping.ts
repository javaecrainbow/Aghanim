import type { EnvironmentId } from "@t3tools/contracts/baseSchemas";
import type { ScopedProjectRef } from "@t3tools/contracts/environment";
import type { SidebarProjectGroupingMode } from "@t3tools/contracts/settings";
import {
  buildProjectGroups,
  deriveLogicalProjectKey,
  deriveLogicalProjectKeyFromSettings,
  derivePhysicalProjectKey,
  type ProjectGroupingSettings,
} from "./logicalProject";
import {
  isPickableProjectMember,
  pickableProjectGroups,
  resolveScratchProjectScopeKey,
  selectGroupDefaultProject,
} from "@t3tools/client-runtime/state/project-grouping";
import { selectProjectWithProvider } from "@t3tools/client-runtime/state/new-thread-project";
import { msg, mSource, type Msg } from "gt-react";

import type { MessageResolver } from "./i18n/messages";
import { buildWorkspaceCollections, isWorkspaceCollectionKey } from "./workspaceCollections";
import type { Project } from "./types";

export const PROJECT_GROUPING_MODE_LABELS: Record<SidebarProjectGroupingMode, string | Msg> = {
  repository: msg({ context: "sidebar project grouping mode" })`Group by repository`,
  repository_path: msg({ context: "sidebar project grouping mode" })`Group by repository path`,
  separate: msg({ context: "sidebar project grouping mode" })`Keep separate`,
};

export function withProjectGroupingOverride(
  overrides: Readonly<Record<string, SidebarProjectGroupingMode>> | undefined,
  overrideKey: string,
  selection: SidebarProjectGroupingMode | "inherit",
): Record<string, SidebarProjectGroupingMode> {
  const next = { ...overrides };
  if (selection === "inherit") delete next[overrideKey];
  else next[overrideKey] = selection;
  return next;
}

export type EnvironmentPresence = "local-only" | "remote-only" | "mixed";

export interface SidebarProjectGroupMember extends Project {
  physicalProjectKey: string;
  environmentLabel: string | null;
}

export interface SidebarProjectSnapshot extends Project {
  sourceProjectKey?: string;
  providerLabel?: string;
  providerThreadKeys?: ReadonlySet<string>;
  providerModelSelection?: Project["defaultModelSelection"];
  projectKey: string;
  displayName: string;
  groupedProjectCount: number;
  environmentPresence: EnvironmentPresence;
  allRemoteMembersAreDesktopLocal: boolean;
  allRemoteMembersAreWsl: boolean;
  memberProjects: readonly SidebarProjectGroupMember[];
  memberProjectRefs: readonly ScopedProjectRef[];
  remoteEnvironmentLabels: readonly string[];
  pinned: boolean;
  archived: boolean;
}

export function projectGroupsSpanEnvironments(
  groups: ReadonlyArray<Pick<SidebarProjectSnapshot, "memberProjects">>,
): boolean {
  const environmentIds = new Set<EnvironmentId>();
  for (const group of groups) {
    for (const member of group.memberProjects) {
      environmentIds.add(member.environmentId);
      if (environmentIds.size > 1) return true;
    }
  }
  return false;
}

export interface SidebarProjectPickerEntry {
  group: SidebarProjectSnapshot;
  targetProject: SidebarProjectGroupMember;
  isPreferred: boolean;
}

export function getSidebarProjectSettingsKey(
  group: SidebarProjectSnapshot,
  settings: ProjectGroupingSettings,
  projects: ReadonlyArray<Project>,
  projectRef?: ScopedProjectRef,
): string {
  if (!group.isScratch && !isWorkspaceCollectionKey(group.projectKey)) return group.projectKey;
  const project =
    group.memberProjects.find(
      (member) =>
        member.environmentId === projectRef?.environmentId && member.id === projectRef.projectId,
    ) ??
    group.memberProjects.find((member) => member.environmentId === projectRef?.environmentId) ??
    group;
  return (
    buildPhysicalToLogicalProjectKeyMap({
      projects,
      settings,
      primaryEnvironmentId: null,
      workspaceCollections: false,
    }).get(derivePhysicalProjectKey(project)) ?? group.projectKey
  );
}

export function resolveSidebarProjectScopeKey(input: {
  readonly groups: ReadonlyArray<SidebarProjectSnapshot>;
  readonly key: string | null;
  readonly settings?: ProjectGroupingSettings;
  readonly canClearMissingScope?: boolean;
}): string | null {
  if (input.key === null) return null;
  const exact = input.groups.find((candidate) => candidate.projectKey === input.key);
  if (exact) return exact.projectKey;
  const matches = input.groups.filter((candidate) => {
    if (!isWorkspaceCollectionKey(candidate.projectKey)) {
      return (
        candidate.isScratch &&
        resolveScratchProjectScopeKey(input.key, candidate.memberProjects, input.settings) ===
          candidate.projectKey
      );
    }
    return (
      candidate.memberProjects.some((member) => {
        if (member.physicalProjectKey === input.key) return true;
        // A scratch workspace may have been saved before its config arrived.
        const project = { ...member };
        delete project.isScratch;
        const logicalKey = input.settings
          ? deriveLogicalProjectKeyFromSettings(project, input.settings)
          : deriveLogicalProjectKey(project);
        return logicalKey === input.key;
      }) ||
      (candidate.memberProjects.every((member) => member.isScratch) &&
        candidate.memberProjects.some(
          (member) => deriveLogicalProjectKey(member, { groupScratchProjects: true }) === input.key,
        ))
    );
  });
  return matches.length === 1
    ? matches[0]!.projectKey
    : input.canClearMissingScope
      ? null
      : input.key;
}

export function resolveSidebarProjectScopeKeys(input: {
  readonly groups: ReadonlyArray<SidebarProjectSnapshot>;
  readonly keys: ReadonlyArray<string>;
  readonly settings?: ProjectGroupingSettings;
  readonly canClearMissingScope?: boolean;
}): string[] {
  return [
    ...new Set(input.keys.flatMap((key) => resolveSidebarProjectScopeKey({ ...input, key }) ?? [])),
  ];
}

export function filterSidebarProjectScopeKeysByEnvironment(input: {
  readonly groups: readonly SidebarProjectSnapshot[];
  readonly environmentIds: readonly EnvironmentId[];
  readonly keys: readonly string[];
  readonly settings: ProjectGroupingSettings;
  readonly excludedEnvironmentIds: ReadonlySet<EnvironmentId>;
}): readonly string[] {
  if (input.environmentIds.every((id) => input.excludedEnvironmentIds.has(id))) return input.keys;
  // Only an explicit deselection drops a project. Already hidden and unloaded groups keep their keys.
  const hidden = new Set(
    input.groups
      .filter((group) =>
        group.memberProjectRefs.every((ref) => input.excludedEnvironmentIds.has(ref.environmentId)),
      )
      .map((group) => group.projectKey),
  );
  return input.keys.filter(
    (key) => !hidden.has(resolveSidebarProjectScopeKey({ ...input, key }) ?? key),
  );
}

export function resolveSidebarProjectScope(
  input: Parameters<typeof resolveSidebarProjectScopeKeys>[0],
) {
  const projectScopeKeys = resolveSidebarProjectScopeKeys(input).filter(
    (key) => !input.groups.some((group) => group.projectKey === key && group.archived),
  );
  const projectGroups =
    projectScopeKeys.length === 0
      ? []
      : pickableProjectGroups(input.groups).filter((group) =>
          projectScopeKeys.includes(group.projectKey),
        );
  const scopedProjectKeys =
    projectGroups.length === 0
      ? null
      : new Set(
          projectGroups.flatMap((group) =>
            group.memberProjectRefs.map((ref) => `${ref.environmentId}:${ref.projectId}`),
          ),
        );
  return { projectScopeKeys, projectGroups, scopedProjectKeys };
}

// Browser history, thread menus and pull-request actions can all ask for the same
// grouping. Keep only the latest settings per immutable project snapshot.
const projectKeyMaps = new WeakMap<
  ReadonlyArray<Project>,
  ProjectGroupingSettings & {
    readonly primaryEnvironmentId: EnvironmentId | null;
    readonly mapping: ReadonlyMap<string, string>;
  }
>();

export function buildPhysicalToLogicalProjectKeyMap(input: {
  projects: ReadonlyArray<Project>;
  settings: ProjectGroupingSettings;
  primaryEnvironmentId: EnvironmentId | null;
  workspaceCollections?: boolean;
  legacyCategoryRules?: Parameters<typeof buildWorkspaceCollections>[0]["legacyCategoryRules"];
}): ReadonlyMap<string, string> {
  const canUseCache =
    input.workspaceCollections !== true && input.legacyCategoryRules === undefined;
  const cached = canUseCache ? projectKeyMaps.get(input.projects) : undefined;
  if (
    cached &&
    cached.primaryEnvironmentId === input.primaryEnvironmentId &&
    cached.sidebarProjectGroupingMode === input.settings.sidebarProjectGroupingMode &&
    cached.sidebarProjectGroupingOverrides === input.settings.sidebarProjectGroupingOverrides
  ) {
    return cached.mapping;
  }
  const mapping = new Map<string, string>();
  const buildGroups =
    input.workspaceCollections === true ? buildWorkspaceCollections : buildProjectGroups;
  const groups = buildGroups({
    projects: input.projects,
    settings: input.settings,
    preferredEnvironmentId: input.primaryEnvironmentId,
    legacyCategoryRules: input.legacyCategoryRules,
  });
  for (const group of groups) {
    for (const member of group.members) {
      mapping.set(member.physicalProjectKey, group.key);
    }
  }
  if (canUseCache) {
    projectKeyMaps.set(input.projects, {
      sidebarProjectGroupingMode: input.settings.sidebarProjectGroupingMode,
      sidebarProjectGroupingOverrides: input.settings.sidebarProjectGroupingOverrides,
      primaryEnvironmentId: input.primaryEnvironmentId,
      mapping,
    });
  }
  return mapping;
}

export function buildSidebarProjectSnapshots(
  input: {
    projects: ReadonlyArray<Project>;
    settings: ProjectGroupingSettings;
    excludedEnvironmentIds?: ReadonlySet<EnvironmentId> | undefined;
    groupScratchProjects?: boolean;
    primaryEnvironmentId: EnvironmentId | null;
    resolveEnvironmentLabel: (environmentId: EnvironmentId) => string | null;
    workspaceCollections?: boolean;
    legacyCategoryRules?: Parameters<typeof buildWorkspaceCollections>[0]["legacyCategoryRules"];
    isDesktopLocalEnvironment?: (environmentId: EnvironmentId) => boolean;
    isWslEnvironment?: (environmentId: EnvironmentId) => boolean;
  },
  resolve: MessageResolver = mSource,
): SidebarProjectSnapshot[] {
  const excluded = input.excludedEnvironmentIds;
  const projects = excluded?.size
    ? input.projects.filter((project) => !excluded.has(project.environmentId))
    : input.projects;
  const groups =
    input.workspaceCollections === true
      ? buildWorkspaceCollections({
          projects,
          groupScratchProjects: input.groupScratchProjects ?? false,
          settings: input.settings,
          preferredEnvironmentId: input.primaryEnvironmentId,
          legacyCategoryRules: input.legacyCategoryRules,
        })
      : buildProjectGroups(
          {
            projects,
            groupScratchProjects: input.groupScratchProjects ?? false,
            settings: input.settings,
            preferredEnvironmentId: input.primaryEnvironmentId,
          },
          resolve,
        );
  return groups.map((group): SidebarProjectSnapshot => {
    const members = group.members.map(
      ({ physicalProjectKey, project }): SidebarProjectGroupMember => ({
        ...project,
        physicalProjectKey,
        environmentLabel: input.resolveEnvironmentLabel(project.environmentId),
      }),
    );
    const representative =
      members.find(
        (member) =>
          member.environmentId === group.representative.environmentId &&
          member.id === group.representative.id,
      ) ?? members[0]!;

    const hasLocal =
      input.primaryEnvironmentId !== null &&
      members.some((member) => member.environmentId === input.primaryEnvironmentId);
    const hasRemote =
      input.primaryEnvironmentId !== null
        ? members.some((member) => member.environmentId !== input.primaryEnvironmentId)
        : false;
    const remoteMembers = members.filter(
      (member) =>
        input.primaryEnvironmentId !== null && member.environmentId !== input.primaryEnvironmentId,
    );
    const remoteEnvironmentLabels = remoteMembers
      .flatMap((member) => (member.environmentLabel ? [member.environmentLabel] : []))
      .filter((label, index, labels) => labels.indexOf(label) === index);
    const isDesktopLocal = input.isDesktopLocalEnvironment ?? (() => false);
    const isWsl = input.isWslEnvironment ?? (() => false);
    const allRemoteMembersAreDesktopLocal =
      remoteMembers.length > 0 &&
      remoteMembers.every((member) => isDesktopLocal(member.environmentId));
    const allRemoteMembersAreWsl =
      remoteMembers.length > 0 && remoteMembers.every((member) => isWsl(member.environmentId));

    return {
      ...representative,
      ...(input.workspaceCollections === true ? { title: group.label } : {}),
      projectKey: group.key,
      displayName: group.label,
      groupedProjectCount: members.length,
      environmentPresence:
        hasLocal && hasRemote ? "mixed" : hasRemote ? "remote-only" : "local-only",
      allRemoteMembersAreDesktopLocal,
      allRemoteMembersAreWsl,
      memberProjects: members,
      memberProjectRefs: group.memberProjectRefs,
      remoteEnvironmentLabels,
      pinned: group.pinned,
      archived: group.archived,
    };
  });
}

export function buildSidebarProjectPickerEntries(input: {
  groups: ReadonlyArray<SidebarProjectSnapshot>;
  preferredProjectRef: ScopedProjectRef | null;
  /** Moves an entry off a machine that has no provider when another of its machines has one. */
  hasReadyProvider?: (project: SidebarProjectGroupMember) => boolean | null;
}) {
  const preferredProjectRef = input.preferredProjectRef;
  const entries = input.groups.flatMap((group): SidebarProjectPickerEntry[] => {
    const members = group.memberProjects.filter(isPickableProjectMember);
    const isPreferred = preferredProjectRef
      ? group.memberProjectRefs.some(
          (projectRef) =>
            projectRef.environmentId === preferredProjectRef.environmentId &&
            projectRef.projectId === preferredProjectRef.projectId,
        )
      : false;
    const preferredProject = preferredProjectRef
      ? (members.find(
          (project) =>
            project.environmentId === preferredProjectRef.environmentId &&
            project.id === preferredProjectRef.projectId,
        ) ??
        selectGroupDefaultProject(
          members.filter((project) => project.environmentId === preferredProjectRef.environmentId),
        ))
      : null;
    const defaultProject =
      preferredProject ??
      members.find(
        (project) => project.environmentId === group.environmentId && project.id === group.id,
      ) ??
      members[0];
    if (!defaultProject) return [];
    const targetProject = input.hasReadyProvider
      ? selectProjectWithProvider(defaultProject, members, input.hasReadyProvider)
      : defaultProject;

    return [{ group, targetProject, isPreferred }];
  });
  // The current project leads, even ahead of pinned projects.
  const preferred = entries.find((entry) => entry.isPreferred);
  if (!preferred) return entries;
  return [preferred, ...entries.filter((entry) => entry !== preferred)];
}
