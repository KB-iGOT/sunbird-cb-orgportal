import { AppNavBarComponent } from './app-nav-bar.component'
import { NavigationEnd } from '@angular/router'
import { of } from 'rxjs'

describe('AppNavBarComponent', () => {
    let component: AppNavBarComponent
    let mockRouter: any
    let mockDomSanitizer: any
    let mockConfigService: any
    let mockTourService: any

    beforeEach(() => {
        mockRouter = {
            events: {
                subscribe: jest.fn(),
            },
            navigateByUrl: jest.fn(),
        }
        mockDomSanitizer = {
            bypassSecurityTrustResourceUrl: jest.fn().mockReturnValue('mockSafeUrl'),
        }
        mockConfigService = {
            instanceConfig: { logos: { app: 'app-logo', appBottomNav: 'bottom-nav-logo' }, primaryNavBar: {}, pageNavBar: {}, primaryNavBarConfig: {} },
            rootOrg: 'root-org',
            restrictedFeatures: new Set(),
            appsConfig: { features: {} },
            tourGuideNotifier: { subscribe: jest.fn() },
        }
        mockTourService = {
            startTour: jest.fn(),
            startPopupTour: jest.fn(),
            cancelPopupTour: jest.fn(),
            // popupTour is stored from this and later guards cancelPopupTour, so it has to
            // hand something back.
            createPopupTour: jest.fn().mockReturnValue({ id: 'popup-tour' }),
            isTourComplete: { subscribe: jest.fn() },
        }

        component = new AppNavBarComponent(
            mockDomSanitizer,
            mockConfigService,
            mockTourService,
            mockRouter,
            // Added since this spec was written; inert stand-ins.
            { unreadCount$: of(0), fetchNotifications: jest.fn() } as any,
            { handleRedirection: jest.fn() } as any,
            { raiseInteractTelemetry: jest.fn() } as any,
            { open: jest.fn() } as any,
        )
    })

    it('should create the component', () => {
        expect(component).toBeTruthy()
    })

    it('should set app icon on ngOnInit', () => {
        component.ngOnInit()
        expect(component.appIcon).toBe('mockSafeUrl')
        expect(component.instanceVal).toBe('root-org')
        expect(component.appBottomIcon).toBe('mockSafeUrl')
    })

    it('should handle navigation events in ngOnInit', () => {
        // The component subscribes to router.events twice - once in the constructor and
        // again in ngOnInit - so replay the event through every registered subscriber
        // rather than guessing which index owns showAppNavBar.
        component.ngOnInit()
        const navEvent = new NavigationEnd(0, '/app/my-dashboard-temp/temp', '/app/my-dashboard-temp/temp')
        mockRouter.events.subscribe.mock.calls.forEach(([cb]: any) => cb(navEvent))
        expect(component.showAppNavBar).toBe(true)
    })

    it('should hide navbar when navigating to logout page', () => {
        component.ngOnInit()
        const logoutEvent = new NavigationEnd(0, '/public/logout', '/public/logout')
        mockRouter.events.subscribe.mock.calls.forEach(([cb]: any) => cb(logoutEvent))
        expect(component.showAppNavBar).toBe(false)
    })

    it('should handle tour guide availability', () => {
        // Replaying a callback that ngOnInit registers, so run it first.
        component.ngOnInit()
        const canShow = true
        mockConfigService.tourGuideNotifier.subscribe.mock.calls.forEach(([cb]: any) => cb(canShow))
        expect(component.isTourGuideAvailable).toBe(true)
        expect(component.popupTour).toBeDefined()
    })

    it('should start a tour', () => {
        component.startTour()
        expect(mockTourService.startTour).toHaveBeenCalled()
        expect(mockTourService.isTourComplete.subscribe).toHaveBeenCalled()
    })

    it('should cancel popup tour', () => {
        // cancelTour is a no-op until a popup tour exists; ngOnInit creates one when the
        // tour guide notifier fires.
        component.popupTour = { id: 'popup-tour' }

        component.cancelTour()
        expect(mockTourService.cancelPopupTour).toHaveBeenCalled()
        expect(component.isTourGuideClosed).toBe(false)
    })

    it('should update btnAppsConfig when mode changes to bottom', () => {
        component.mode = 'bottom'
        component.ngOnChanges({
            mode: {
                currentValue: 'bottom',
                previousValue: 'top',
                firstChange: false,
                isFirstChange: jest.fn().mockReturnValue(false),
            },
        })
        expect(component.btnAppsConfig.widgetData.showTitle).toBe(true)
    })

    it('should update btnAppsConfig when mode changes to top', () => {
        component.mode = 'top'
        component.ngOnChanges({
            mode: {
                currentValue: 'top',
                previousValue: 'bottom',
                firstChange: false,
                isFirstChange: jest.fn().mockReturnValue(false),
            },
        })
        expect(component.btnAppsConfig.widgetData.showTitle).toBeUndefined()
    })

    it('should navigate to the dashboard', () => {
        component.showDashboard()
        expect(mockRouter.navigateByUrl).toHaveBeenCalledWith('app/my-dashboard-temp/temp')
    })

    describe('dashboard menu', () => {
        const mdo = { id: 'mdo', label: 'MDO Dashboard', url: '/app/my-dashboard', openInNewTab: true }
        const demand = { id: 'demand', label: 'Demand Dashboard', url: '/app/demand', enabled: true }
        beforeEach(() => {
            mockConfigService.appsConfig = { features: { feature_mydashboard: { id: 'feature_mydashboard' } } }
        })

        const load = (dashboardMenu?: any) => {
            mockConfigService.globalConfig = { cbpPlanYear: {}, dashboardMenu }
            component.ngOnInit()
            return component.dashboardMenu
        }

        it('should keep only enabled options that have a label and url', () => {
            const menu = load({
                icon: 'bar_chart',
                options: [
                    mdo,
                    demand,
                    { ...demand, id: 'off', enabled: false },
                    { ...demand, id: 'noUrl', url: '' },
                    { ...demand, id: 'noLabel', label: '' },
                    null,
                ],
            })
            expect(menu && menu.icon).toBe('bar_chart')
            expect(menu && menu.options.map(option => option.id)).toEqual(['mdo', 'demand'])
        })

        it.each([
            ['is missing', undefined],
            ['is switched off', { enabled: false, options: [mdo] }],
            ['has no options list', { enabled: true }],
            ['has no usable option', { options: [{ ...mdo, enabled: false }] }],
        ])('should fall back to the feature button when the menu %s', (_case, menu) => {
            expect(load(menu)).toBeNull()
            expect(component.isDashboardActive()).toBe(false)
        })

        it('should fall back to the feature button when the global config failed to load', () => {
            mockConfigService.globalConfig = null
            component.ngOnInit()
            expect(component.dashboardMenu).toBeNull()
        })

        it.each([
            ['the user has no access to the dashboard feature', { features: { feature_home: {} } }],
            ['the apps config is not loaded', null],
        ])('should not show the menu when %s', (_case, appsConfig) => {
            mockConfigService.appsConfig = appsConfig
            expect(load({ options: [mdo, demand] })).toBeNull()
        })

        it('should be active only on a same-tab dashboard', () => {
            load({ options: [mdo, demand] })
            mockRouter.url = '/app/demand?tab=1'
            expect(component.isDashboardActive()).toBe(true)
            mockRouter.url = '/app/my-dashboard'
            expect(component.isDashboardActive()).toBe(false)
        })
    })
})
