---
name: BDCT generated query hooks
description: All React Query hooks (both query and mutation) are generated in api.ts — no custom-hooks.ts needed
---

All hooks in `lib/api-client-react/src/generated/api.ts` use two patterns:

- **Query hooks** (declared with `export function use*`): `useGetMe`, `useGetDashboard`, `useGetSession`, `useListSessions`, `useListAllSessions`, `useListStructures`, `useGetStructure`, `useGetSessionResults`, `useGetRecommendations`, `useGetMaturityReport`, `useGetRecommendationsReport`, `useGetAnalytics`, `useGetIndicators`, `useListStructureUsers`
- **Mutation hooks** (declared with `export const use*`): `useLogin`, `useLogout`, `useCreateSession`, `useSaveResponses`, `useSubmitSession`, `useCreateStructure`, `useUpdateStructure`, `useDeleteStructure`, `useInviteUser`, `useResetStructureUserPassword`, `useGenerateRecommendations`

**Why:** Orval generates two export styles — `function` keyword for queries, `const` for mutations. My first grep only matched `^export const use` and missed `^export function use`, leading to false belief that query hooks didn't exist.

**How to apply:** grep for both `^export function use` and `^export const use` when checking available hooks. No need to create `custom-hooks.ts`.
