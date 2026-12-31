import { Component, Input, OnChanges, OnDestroy, OnInit, SimpleChanges } from '@angular/core'
import { DomSanitizer, SafeUrl } from '@angular/platform-browser'
import { IBtnAppsConfig, CustomTourService } from '@sunbird-cb/collection'
import { NsWidgetResolver } from '@sunbird-cb/resolver-v2'
import { ConfigurationsService, EventService, NsInstanceConfig, NsPage } from '@sunbird-cb/utils-v2'
import { Router, NavigationStart, NavigationEnd, Event } from '@angular/router'
import { LibNotificationsService } from '@sunbird-cb/notification'
import { NotificationsService } from '../../services/notifications.service'
import * as _ from 'lodash'
import { Subscription } from 'rxjs'
import { environment } from '../../../environments/environment'
import { MatSnackBar } from '@angular/material/snack-bar'

export interface IDashboardMenuOption {
  id: string
  label: string
  url: string
  /** Looker dashboard that IframeDashboardComponent shows at `url` */
  lookerURL?: string
  enabled?: boolean
  openInNewTab?: boolean
  toolTip?: string
}

export interface IDashboardMenu {
  enabled?: boolean
  icon?: string
  toolTip?: string
  options: IDashboardMenuOption[]
}

/** Only an explicit `enabled: false` in the form switches a menu or option off */
const isSwitchedOn = (entry: { enabled?: boolean }) => entry.enabled ?? true

@Component({
    selector: 'ws-app-nav-bar',
    templateUrl: './app-nav-bar.component.html',
    styleUrls: ['./app-nav-bar.component.scss'],
    standalone: false
})
export class AppNavBarComponent implements OnInit, OnChanges, OnDestroy {
  @Input() mode: 'top' | 'bottom' = 'top'
  @Input() notificationsCount: any = 0
  // @Input()
  // @HostBinding('id')
  // public id!: string
  basicBtnAppsConfig: NsWidgetResolver.IRenderConfigWithTypedData<IBtnAppsConfig> = {
    widgetType: 'actionButton',
    widgetSubType: 'actionButtonApps',
    widgetData: { allListingUrl: '/app/features' },
  }
  instanceVal = ''
  btnAppsConfig!: NsWidgetResolver.IRenderConfigWithTypedData<IBtnAppsConfig>
  appIcon: SafeUrl | null = null
  appBottomIcon?: SafeUrl
  primaryNavbarBackground: Partial<NsPage.INavBackground> | null = null
  primaryNavbarConfig: NsInstanceConfig.IPrimaryNavbarConfig | null = null
  pageNavbar: Partial<NsPage.INavBackground> | null = null
  featureApps: string[] = []
  isHelpMenuRestricted = false
  isTourGuideAvailable = false
  isTourGuideClosed = false
  showAppNavBar = false
  isSetUpPage = false
  popupTour: any
  showDropdown: boolean = false
  private myNotificationsSubscription!: Subscription
  environment: any
  roles: string[] = []
  /** Header feature button that is replaced by the dashboard dropdown when the form provides one */
  readonly dashboardFeatureId = 'feature_mydashboard'
  dashboardMenu: IDashboardMenu | null = null
  constructor(
    private domSanitizer: DomSanitizer,
    private configSvc: ConfigurationsService,
    private tourService: CustomTourService,
    private router: Router,
    private libNotificationsService: LibNotificationsService,
    private notificationsService: NotificationsService,
    private events: EventService,
    private snackBar: MatSnackBar,
  ) {
    this.environment = environment
    this.btnAppsConfig = { ...this.basicBtnAppsConfig }
    if (this.configSvc.restrictedFeatures) {
      this.isHelpMenuRestricted = this.configSvc.restrictedFeatures.has('helpNavBarMenu')
    }
    this.router.events.subscribe(event => {
      if (event instanceof NavigationStart) {
        this.cancelTour()
      } else if (event instanceof NavigationEnd) {
        this.routeSubs(event)
        this.cancelTour()
      }
    })
    if (this.configSvc && this.configSvc.unMappedUser && this.configSvc.unMappedUser.roles) {
      this.roles = this.configSvc.unMappedUser.roles
    }
  }

  ngOnInit() {
    this.dashboardMenu = this.getDashboardMenu()
    this.router.events.subscribe((e: Event) => {
      if (e instanceof NavigationEnd) {
        if (e.url.includes('/public/logout')) {
          this.showAppNavBar = false
        } else if ((e.url.includes('/app/setup') && this.configSvc.instanceConfig && !this.configSvc.instanceConfig.showNavBarInSetup)) {
          this.showAppNavBar = false
        } else {
          this.showAppNavBar = true
        }
      }
    })

    if (this.configSvc.instanceConfig) {
      this.appIcon = this.domSanitizer.bypassSecurityTrustResourceUrl(
        this.configSvc.instanceConfig.logos.app,
      )
      this.instanceVal = this.configSvc.rootOrg || ''
      if (this.configSvc.instanceConfig.logos.appBottomNav) {
        this.appBottomIcon = this.domSanitizer.bypassSecurityTrustResourceUrl(
          this.configSvc.instanceConfig.logos.appBottomNav,
        )
      }
      this.primaryNavbarBackground = this.configSvc.primaryNavBar
      this.pageNavbar = this.configSvc.pageNavBar
      this.primaryNavbarConfig = this.configSvc.primaryNavBarConfig
    }
    if (this.configSvc.appsConfig) {
      this.featureApps = Object.keys(this.configSvc.appsConfig.features)
    }
    this.configSvc.tourGuideNotifier.subscribe(canShow => {
      if (
        this.configSvc.restrictedFeatures &&
        !this.configSvc.restrictedFeatures.has('tourGuide')
      ) {
        this.isTourGuideAvailable = canShow
        this.popupTour = this.tourService.createPopupTour()
      }
    })
    if (this.configSvc.unMappedUser && this.configSvc.unMappedUser.identifier) {
      this.getMyCount()
    }

    this.myNotificationsSubscription = this.libNotificationsService.unreadCount$.subscribe((res: number) => {
      if (res > 0) {
        this.getMyCount()
      }
    })
  }

  /**
   * Dashboard dropdown, read from `data.dashboardMenu` of the global page-configuration form
   * that InitService loads at startup. Null when it is missing, switched off or has no usable
   * option, so the header keeps the feature button configured in apps.json.
   *
   * Also null when the user has no access to the dashboard feature: InitService drops such
   * features from appsConfig, and the feature button then renders nothing.
   */
  private getDashboardMenu(): IDashboardMenu | null {
    if (!_.has(this.configSvc.appsConfig, ['features', this.dashboardFeatureId])) {
      return null
    }
    const menu: IDashboardMenu | undefined = _.get(this.configSvc.globalConfig, 'dashboardMenu')
    if (!menu || !isSwitchedOn(menu) || !Array.isArray(menu.options)) {
      return null
    }
    const options = menu.options.filter(option => option && isSwitchedOn(option) && option.label && option.url)
    return options.length ? { ...menu, options } : null
  }

  /** Highlights the dashboard icon while the user is on one of its same-tab dashboards */
  isDashboardActive(): boolean {
    return !!this.dashboardMenu && this.dashboardMenu.options
      .some(option => !option.openInNewTab && this.router.url.startsWith(option.url))
  }

  routeSubs(e: NavigationEnd) {
    // this.router.events.subscribe((e: Event) => {
    //   if (e instanceof NavigationEnd) {
    if (e.url.includes('/app/setup')) {
      this.isSetUpPage = true
    } else {
      this.isSetUpPage = false
    }
  }

  ngOnChanges(changes: SimpleChanges) {
    for (const property in changes) {
      if (property === 'mode') {
        if (this.mode === 'bottom') {
          this.btnAppsConfig = {
            ...this.basicBtnAppsConfig,
            widgetData: {
              ...this.basicBtnAppsConfig.widgetData,
              showTitle: true,
            },
          }
        } else {
          this.btnAppsConfig = {
            ...this.basicBtnAppsConfig,
          }
        }
      }
    }
  }

  startTour() {
    this.tourService.startTour()
    this.tourService.isTourComplete.subscribe((result: boolean) => {
      if ((result)) {
        this.tourService.startPopupTour()
        this.configSvc.completedTour = true
        this.configSvc.prefChangeNotifier.next({ completedTour: this.configSvc.completedTour })
        // this.tour = tour
        setTimeout(
          () => {
            this.tourService.cancelPopupTour()
          },
          3000,
        )
      }
    })
  }
  cancelTour() {
    if (this.popupTour) {
      this.tourService.cancelPopupTour()
      this.isTourGuideClosed = false
    }

  }

  showDashboard() {
    this.router.navigateByUrl('app/my-dashboard-temp/temp')
  }

  onBellClick() {
    if (this.notificationsCount > 0) {
      this.notificationsService.resetNotificationsCount().subscribe((res: any) => {
        if (res.responseCode === 'OK') {
          this.notificationsCount = 0
        }
      }, error => {
        console.error('Error while fetching notifications count', error)
      })
    }
    this.showDropdown = false
    setTimeout(() => {
      this.showDropdown = true
    })
  }
  onMenuClosed() {
    this.showDropdown = false
  }

  viewAllClick(event: any) {
    if (event.category) {
      this.raiseTelemetryEventForNotification(event)
      this.notificationsService.handleRedirection(event, this.environment, this.roles, this.snackBar)
    } else {
      this.router.navigate(['/app/home/notifications'], { queryParams: { tab: event } })
    }
  }

  getMyCount() {
    this.notificationsService.getNotificationsData().subscribe((res: any) => {
      this.notificationsCount = _.get(res, 'result.unread', 0)
    }, error => {
      console.error('Error while fetching notifications count', error)
      this.notificationsCount = 0
    })
  }

  raiseTelemetryEventForNotification(notification: any) {
    this.events.raiseInteractTelemetry(
      {
        type: 'click',
        subType: 'notification-engine',
        id: notification.notification_id,
      },
      {},
      {
        module: 'Home',
      }
    )
  }

  ngOnDestroy() {
    if (this.myNotificationsSubscription) {
      this.myNotificationsSubscription.unsubscribe()
    }
  }

  routeToHome() {
    if (this.configSvc.userRoles?.has('community_moderator') && !this.configSvc.userRoles?.has('mdo_leader') && !this.configSvc.userRoles?.has('mdo_admin')) {
      this.router.navigate(['/app/home/community'])
    } else {
      this.router.navigate(['/app/home'])
    }
  }
}
