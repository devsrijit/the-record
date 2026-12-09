// Ambient module declarations must stay a script file, so types come in through import().
/* eslint-disable @typescript-eslint/consistent-type-imports */
declare module "*.md" {
  const doc: import("./schema").EntryDoc;
  export default doc;
}

declare module "virtual:record/entries" {
  export const entries: import("./schema").EntryMeta[];
}
