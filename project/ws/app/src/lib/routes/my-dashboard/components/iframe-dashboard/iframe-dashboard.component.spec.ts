import { HttpClient } from '@angular/common/http'
import { NO_ERRORS_SCHEMA } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { provideRouter, Router } from '@angular/router'
import { RouterTestingHarness } from '@angular/router/testing'
import { ConfigurationsService } from '@sunbird-cb/utils-v2'
import { BehaviorSubject, NEVER, of, Subject, throwError } from 'rxjs'
import { CreateMDOService } from '../../../../head/work-allocation-table/create-mdo.services'
import { MyDashboardModule } from '../../my-dashboard.module'
import { MyDashboardHomeComponent } from '../my-dashboard-home/my-dashboard-home.component'
import {
    TrainingPlanDashboardviewComponent,
} from '../training-plan-dashboardview/training-plan-dashboardview/training-plan-dashboardview.component'
import { IframeDashboardComponent } from './iframe-dashboard.component'

const LOOKER_API = '/apis/proxies/v8/looker/dashboard'
const signedUrl = 'https://test-looker-url.com/signed'
const user = { userId: 'test-user-id', rootOrgId: 'test-org-id', roles: ['MDO_LEADER'], firstName: 'Test User' }

const option = (id: string, dashboard: number, label: string) => ({
    id,
    label,
    url: `/app/my-dashboard/${id}-dashboard`,
    lookerURL: `https://karamyogibharat.cloud.looker.com/dashboards/${dashboard}`,
    enabled: true,
})
const kkk = option('kkk', 54, 'KKK State Dashboard')
const cbp = option('cbp', 15, 'CBP Dashboard')

const payload = (embedUrl: string, firstName = user.firstName) => ({
    request: {
        embedUrl,
        userAttributes: { firstName, roles: user.roles, orgId: user.rootOrgId, userId: user.userId },
    },
})

describe('IframeDashboardComponent', () => {
    let component: IframeDashboardComponent
    let params: BehaviorSubject<any>
    let router: any
    let configSvc: any
    let http: any
    let mdoService: any

    const setOptions = (options: any, menu = {}) => configSvc.globalConfig = { dashboardMenu: { options, ...menu } }
    const iframeSrc = () => component.lookerIframe.nativeElement.src
    const expectError = () => {
        expect(component.isLoading).toBe(false)
        expect(component.errorMessage).toBeTruthy()
        expect(iframeSrc()).toBe('about:blank')
    }

    beforeEach(() => {
        params = new BehaviorSubject({})
        router = { url: kkk.url }
        configSvc = { unMappedUser: user }
        setOptions([null, kkk, cbp])
        http = { get: jest.fn().mockReturnValue(of({ result: { response: user } })) }
        mdoService = { getDashboardData: jest.fn().mockReturnValue(of({ signedUrl })) }
        component = new IframeDashboardComponent({ paramMap: params } as any, router, configSvc, http, mdoService)
        component.lookerIframe = { nativeElement: { src: 'about:blank' } } as any
    })

    it.each([
        ['54', kkk, '/embed/dashboards/54'],
        ['15', cbp, '/embed/dashboards/15'],
    ])('should load dashboard %s from the option matching the route', (_id, config, embedUrl) => {
        router.url = `${config.url}?tab=1#top`
        component.ngOnInit()
        expect(mdoService.getDashboardData).toHaveBeenCalledTimes(1)
        expect(mdoService.getDashboardData).toHaveBeenCalledWith(LOOKER_API, payload(embedUrl))
        expect(component.dashboardTitle).toBe(config.label)
        expect(component.errorMessage).toBe('')
        expect(iframeSrc()).toBe(signedUrl)
    })

    it('should treat a missing enabled flag as enabled, like the header menu', () => {
        setOptions([{ ...kkk, enabled: undefined }])
        component.ngOnInit()
        expect(iframeSrc()).toBe(signedUrl)
    })

    // Every row needs three values, otherwise jest passes `done` as the third argument
    it.each<[string, any, any]>([
        ['the option is disabled', [{ ...kkk, enabled: false }], {}],
        ['the whole menu is disabled', [kkk], { enabled: false }],
        ['no option matches the route', [cbp], {}],
        ['there are no options', undefined, {}],
        ['lookerURL is missing', [{ ...kkk, lookerURL: undefined }], {}],
        ...[
            'not a url',
            'http://karamyogibharat.cloud.looker.com/dashboards/54',
            'https://evil.com/dashboards/54',
            'https://karamyogibharat.cloud.looker.com.evil.com/dashboards/54',
            'https://karamyogibharat.cloud.looker.com@evil.com/dashboards/54',
            'https://karamyogibharat.cloud.looker.com/looks/54',
            'https://karamyogibharat.cloud.looker.com/dashboards/',
            'https://karamyogibharat.cloud.looker.com/dashboards/../admin',
        ].map((lookerURL): [string, any, any] => [`lookerURL is ${lookerURL}`, [{ ...kkk, lookerURL }], {}]),
    ])('should show an error without calling any api when %s', (_case, options, menu) => {
        configSvc.unMappedUser = undefined
        setOptions(options, menu)
        component.ngOnInit()
        expect(http.get).not.toHaveBeenCalled()
        expect(mdoService.getDashboardData).not.toHaveBeenCalled()
        expectError()
    })

    it('should show an error when the global config failed to load', () => {
        configSvc.globalConfig = null
        component.ngOnInit()
        expect(mdoService.getDashboardData).not.toHaveBeenCalled()
        expectError()
    })

    it('should fall back to userId when firstName is empty', () => {
        configSvc.unMappedUser = { ...user, firstName: '' }
        component.ngOnInit()
        expect(mdoService.getDashboardData).toHaveBeenCalledWith(LOOKER_API, payload('/embed/dashboards/54', user.userId))
    })

    it('should read the profile api only when unMappedUser is missing', () => {
        component.ngOnInit()
        expect(http.get).not.toHaveBeenCalled()

        configSvc.unMappedUser = undefined
        params.next({})
        expect(http.get).toHaveBeenCalledWith('/apis/proxies/v8/api/user/v2/read')
        expect(mdoService.getDashboardData).toHaveBeenLastCalledWith(LOOKER_API, payload('/embed/dashboards/54'))
    })

    it.each([
        ['has no user', of({})],
        ['has no userId', of({ result: { response: { roles: [] } } })],
        ['fails', throwError(() => new Error('failed'))],
    ])('should show an error without calling looker when the profile api %s', (_case, response) => {
        configSvc.unMappedUser = undefined
        http.get.mockReturnValue(response)
        component.ngOnInit()
        expect(mdoService.getDashboardData).not.toHaveBeenCalled()
        expectError()
    })

    it.each([
        ['fails', throwError(() => new Error('failed'))],
        ['is empty', of(null)],
        ['has no signedUrl', of({})],
        ['has an unsafe signedUrl', of({ signedUrl: 'javascript:alert(1)' })],
    ])('should show an error when the looker response %s', (_case, response) => {
        mdoService.getDashboardData.mockReturnValue(response)
        component.ngOnInit()
        expectError()
    })

    it('should recover from an error when another dashboard is opened', () => {
        mdoService.getDashboardData.mockReturnValueOnce(throwError(() => new Error('failed')))
        component.ngOnInit()
        expectError()
        router.url = cbp.url
        params.next({})
        expect(component.errorMessage).toBe('')
        expect(iframeSrc()).toBe(signedUrl)
    })

    it('should clear the old dashboard and ignore its late response when switching', () => {
        const first = new Subject<any>()
        const second = new Subject<any>()
        mdoService.getDashboardData.mockReturnValueOnce(first).mockReturnValueOnce(second)
        component.ngOnInit()
        router.url = cbp.url
        params.next({})
        first.next({ signedUrl: 'https://stale.com' })
        expect(component.isLoading).toBe(true)
        expect(iframeSrc()).toBe('about:blank')

        second.next({ signedUrl })
        expect(component.isLoading).toBe(false)
        expect(iframeSrc()).toBe(signedUrl)
    })

    it('should ignore a response that arrives after leaving the page', () => {
        const response = new Subject<any>()
        mdoService.getDashboardData.mockReturnValue(response)
        component.ngOnInit()
        component.ngOnDestroy()
        response.next({ signedUrl })
        expect(iframeSrc()).toBe('about:blank')
    })
})

describe('my-dashboard routes', () => {
    let harness: RouterTestingHarness
    let getDashboardData: jest.Mock

    beforeEach(async () => {
        getDashboardData = jest.fn().mockReturnValue(of({ signedUrl }))
        const globalConfig = { dashboardMenu: { options: [kkk, cbp] } }
        TestBed.configureTestingModule({
            schemas: [NO_ERRORS_SCHEMA],
            providers: [
                provideRouter([{ path: 'app/my-dashboard', loadChildren: () => MyDashboardModule }]),
                { provide: ConfigurationsService, useValue: { globalConfig, unMappedUser: user } },
                { provide: HttpClient, useValue: { get: () => NEVER } },
                { provide: CreateMDOService, useValue: { getDashboardData } },
            ],
        })
        harness = await RouterTestingHarness.create()
    })

    it.each([
        ['', MyDashboardHomeComponent],
        ['/temp', MyDashboardHomeComponent],
        ['/dashboard-view', TrainingPlanDashboardviewComponent],
        ['/kkk-dashboard', IframeDashboardComponent],
        ['/cbp-dashboard', IframeDashboardComponent],
    ])('should open the right component for /app/my-dashboard%s', async (path, expected) => {
        expect(await harness.navigateByUrl(`/app/my-dashboard${path}`)).toBeInstanceOf(expected)
    })

    it('should render the new dashboard when switching between two of them', async () => {
        const first = await harness.navigateByUrl(kkk.url)
        const iframe = harness.fixture.nativeElement.querySelector('iframe')
        expect(iframe.title).toBe(kkk.label)
        expect(iframe.src).toBe(signedUrl)
        expect(iframe.classList).not.toContain('not-ready')

        expect(await harness.navigateByUrl(cbp.url)).toBe(first)
        expect(TestBed.inject(Router).url).toBe(cbp.url)
        expect(iframe.title).toBe(cbp.label)
        expect(getDashboardData.mock.calls.map(([, body]) => body.request.embedUrl))
            .toEqual(['/embed/dashboards/54', '/embed/dashboards/15'])
    })
})
