import { HttpClient } from '@angular/common/http'
import { Component, ElementRef, OnDestroy, OnInit, ViewChild } from '@angular/core'
import { ActivatedRoute, Router } from '@angular/router'
import { ConfigurationsService } from '@sunbird-cb/utils-v2'
import { Observable, of, Subscription } from 'rxjs'
import { catchError, map, switchMap } from 'rxjs/operators'
/* tslint:disable */
import _ from 'lodash'
/* tslint:enable */
import { IDashboardMenu, IDashboardMenuOption } from 'src/app/component/app-nav-bar/app-nav-bar.component'
import { CreateMDOService } from '../../../../head/work-allocation-table/create-mdo.services'

const endpoint = {
  profilePid: '/apis/proxies/v8/api/user/v2/read',
  lookerProDashboard: '/apis/proxies/v8/looker/dashboard',
}
/** Trusted Looker origin and dashboard path. Kept in code so that the form cannot widen what is trusted. */
const LOOKER_DASHBOARD_URL = /^https:\/\/karamyogibharat\.cloud\.looker\.com(\/dashboards\/[\w:-]+)\/?$/

/**
 * Shows the Looker dashboard whose `url` in the global form's `dashboardMenu.options` is the current route.
 * The signed URL grants access to the dashboard: it must never be stored or logged.
 */
@Component({
    selector: 'ws-app-iframe-dashboard',
    templateUrl: './iframe-dashboard.component.html',
    styleUrls: ['./iframe-dashboard.component.scss'],
    standalone: false,
})
export class IframeDashboardComponent implements OnInit, OnDestroy {
  // static: the iframe is always in the DOM, so it is available from ngOnInit
  @ViewChild('lookerIframe', { static: true }) lookerIframe!: ElementRef<HTMLIFrameElement>
  isLoading = true
  errorMessage = ''
  dashboardTitle = ''
  private dashboardSubscription?: Subscription

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private configSvc: ConfigurationsService,
    private http: HttpClient,
    private mdoService: CreateMDOService,
  ) { }

  ngOnInit() {
    // Angular reuses this component between dashboards; switchMap drops the previous dashboard's response
    this.dashboardSubscription = this.route.paramMap
      .pipe(switchMap(() => this.loadDashboard().pipe(catchError(() => of(null)))))
      .subscribe(data => {
        this.isLoading = false
        if (data && /^https:\/\//.test(data.signedUrl)) {
          this.lookerIframe.nativeElement.src = data.signedUrl
        } else {
          this.errorMessage = 'Unable to load the dashboard. Please refresh the page or try again later.'
        }
      })
  }

  ngOnDestroy() {
    this.dashboardSubscription?.unsubscribe()
  }

  private loadDashboard(): Observable<any> {
    const dashboard = this.getDashboardConfig()
    this.isLoading = true
    this.errorMessage = ''
    this.dashboardTitle = dashboard?.label || 'Dashboard'
    this.lookerIframe.nativeElement.src = 'about:blank'

    const [, dashboardPath] = LOOKER_DASHBOARD_URL.exec(dashboard?.lookerURL || '') || []
    if (!dashboardPath) {
      return of(null)
    }
    return this.getUser().pipe(switchMap(user => user && user.userId
      ? this.mdoService.getDashboardData(endpoint.lookerProDashboard, this.getRequestPayload(user, `/embed${dashboardPath}`))
      : of(null)))
  }

  /** Enabled menu option of the current route. As in the header, only an explicit `enabled: false` switches it off */
  private getDashboardConfig(): IDashboardMenuOption | undefined {
    const menu: IDashboardMenu | undefined = _.get(this.configSvc.globalConfig, 'dashboardMenu')
    const url = this.router.url.split(/[?#]/)[0]
    return menu?.enabled === false
      ? undefined
      : _.find(menu?.options, option => option?.url === url && option.enabled !== false)
  }

  private getUser(): Observable<any> {
    if (this.configSvc.unMappedUser) {
      return of(this.configSvc.unMappedUser)
    }
    return this.http.get<any>(endpoint.profilePid).pipe(map(res => _.get(res, 'result.response')))
  }

  private getRequestPayload(user: any, embedUrl: string) {
    return {
      request: {
        embedUrl,
        userAttributes: {
          roles: user.roles,
          orgId: user.rootOrgId,
          userId: user.userId,
          firstName: user.firstName || user.userId,
        },
      },
    }
  }
}
