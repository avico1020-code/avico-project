/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as arrangementChecklistAnswers from "../arrangementChecklistAnswers.js";
import type * as engineers from "../engineers.js";
import type * as generalContactDepartments from "../generalContactDepartments.js";
import type * as generalContacts from "../generalContacts.js";
import type * as lib_outlookCrypto from "../lib/outlookCrypto.js";
import type * as miscWorks from "../miscWorks.js";
import type * as notebookTaskContacts from "../notebookTaskContacts.js";
import type * as notebookTaskEntries from "../notebookTaskEntries.js";
import type * as notebookTaskLinks from "../notebookTaskLinks.js";
import type * as notebookTasks from "../notebookTasks.js";
import type * as outlook from "../outlook.js";
import type * as projectArrangements from "../projectArrangements.js";
import type * as projectContacts from "../projectContacts.js";
import type * as projectJournal from "../projectJournal.js";
import type * as projectLinks from "../projectLinks.js";
import type * as projectOpenProjects from "../projectOpenProjects.js";
import type * as projectStatus from "../projectStatus.js";
import type * as projects from "../projects.js";
import type * as stickyNotes from "../stickyNotes.js";
import type * as users from "../users.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  arrangementChecklistAnswers: typeof arrangementChecklistAnswers;
  engineers: typeof engineers;
  generalContactDepartments: typeof generalContactDepartments;
  generalContacts: typeof generalContacts;
  "lib/outlookCrypto": typeof lib_outlookCrypto;
  miscWorks: typeof miscWorks;
  notebookTaskContacts: typeof notebookTaskContacts;
  notebookTaskEntries: typeof notebookTaskEntries;
  notebookTaskLinks: typeof notebookTaskLinks;
  notebookTasks: typeof notebookTasks;
  outlook: typeof outlook;
  projectArrangements: typeof projectArrangements;
  projectContacts: typeof projectContacts;
  projectJournal: typeof projectJournal;
  projectLinks: typeof projectLinks;
  projectOpenProjects: typeof projectOpenProjects;
  projectStatus: typeof projectStatus;
  projects: typeof projects;
  stickyNotes: typeof stickyNotes;
  users: typeof users;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
