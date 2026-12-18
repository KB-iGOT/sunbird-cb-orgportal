import { TestBed } from '@angular/core/testing'
import { provideHttpClient } from '@angular/common/http'
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing'
import { UpdatePlanResolveService } from './update-plan-resolve.service'
import { TrainingPlanService } from '../services/traininig-plan.service'
import { TrainingPlanDataSharingService } from '../services/training-plan-data-share.service'
import { CreatePlanComponent } from '../routes/create-plan/create-plan.component'
import { PreviewPlanComponent } from '../routes/preview-plan/preview-plan.component'

// The edit and the preview routes both read the plan with this resolver
describe('UpdatePlanResolveService', () => {
  const SEARCH_URL = 'apis/proxies/v8/sunbirdigot/search'
  let http: HttpTestingController
  let resolver: UpdatePlanResolveService

  const savedContentList = [
    { identifier: 'do_retired', mandatory: true },
    { identifier: 'do_live', mandatory: false },
    { identifier: 'do_unreadable', mandatory: false },
  ]
  const searchResult = [
    { identifier: 'do_live', name: 'Live course', status: 'Live' },
    { identifier: 'do_retired', name: 'Retired course', status: 'Retired' },
  ]

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] })
    http = TestBed.inject(HttpTestingController)
    resolver = new UpdatePlanResolveService(
      TestBed.inject(TrainingPlanService), { configSvc: {} } as any, { fetchUserGroup: jest.fn() } as any)
  })

  afterEach(() => http.verify())

  const resolvePlan = () => {
    let plan: any
    let searchRequest: any
    resolver.resolve({ paramMap: { get: () => 'plan1' } } as any).subscribe(res => plan = res)
    http.expectOne(req => req.url.endsWith('/cbplan/v4/admin/read/plan1')).flush({
      result: {
        content: {
          name: 'Plan', status: 'Live', contentType: 'Course', assignmentType: 'AllUser',
          contextData: {}, contentList: savedContentList,
        },
      },
    })
    const search = http.expectOne(SEARCH_URL)
    searchRequest = search.request.body.request
    search.flush({ result: { content: searchResult } })
    return { plan, searchRequest }
  }

  it('should search the plan content by id, live and retired, in a single call', () => {
    const { searchRequest } = resolvePlan()

    expect(searchRequest).toEqual({
      secureSettings: false,
      filters: {
        identifier: ['do_retired', 'do_live', 'do_unreadable'],
        status: ['Live', 'Retired'],
      },
      offset: 0,
      limit: 3,
      fields: expect.arrayContaining(['name', 'identifier', 'courseCategory', 'status']),
    })
  })

  it('should keep the status, the order and the mandatory flag of the plan content', () => {
    const { plan } = resolvePlan()

    expect(plan.contentList).toEqual([
      { identifier: 'do_retired', name: 'Retired course', status: 'Retired', mandatory: true },
      { identifier: 'do_live', name: 'Live course', status: 'Live', mandatory: false },
      { identifier: 'do_unreadable', mandatory: false },
    ])
  })

  it('should keep retired content on the plan being edited and on its update payload', () => {
    const { plan } = resolvePlan()
    const tpdsSvc = new TrainingPlanDataSharingService()

    new CreatePlanComponent({ snapshot: { data: { contentData: plan } } } as any, tpdsSvc).ngOnInit()

    expect(tpdsSvc.trainingPlanSelectedContent.map(item => item.status)).toEqual(['Retired', 'Live', undefined])
    expect(tpdsSvc.buildContentListPayload(tpdsSvc.getContentList())).toEqual(savedContentList)
  })

  it('should list retired content with its status on the preview', () => {
    const { plan } = resolvePlan()
    const preview = new PreviewPlanComponent(
      {} as any, { snapshot: { data: { contentData: plan } } } as any, new TrainingPlanDataSharingService())

    preview.ngOnInit()

    expect(preview.contentList.map((item: any) => item.status)).toEqual(['Retired', 'Live', undefined])
  })
})
