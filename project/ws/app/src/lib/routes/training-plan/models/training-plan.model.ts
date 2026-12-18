export namespace TrainingPlanContent {
  export enum TTabLabelKey {
    CREATE_PLAN = 'createPlan',
    ADD_CONTENT = 'addContent',
    ADD_ASSIGNEE = 'addAssignee',
    ADD_TIMELINE = 'addTimeline',
    ADD_ACCESS_SETTINGS = 'addAccessSettings',
  }

  export const STATUS_LIVE = 'Live'
  export const STATUS_RETIRED = 'Retired'
  /** Status filter of every content search of the training plan, retired content is shown as such */
  export const CONTENT_SEARCH_STATUS = [STATUS_LIVE, STATUS_RETIRED]
}
