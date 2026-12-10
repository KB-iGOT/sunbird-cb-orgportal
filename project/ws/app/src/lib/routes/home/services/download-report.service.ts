import { Injectable } from '@angular/core'
import { HttpClient, HttpErrorResponse, HttpResponse } from '@angular/common/http'
import { forkJoin, Observable, of } from 'rxjs'
import { ConfigurationsService } from '@sunbird-cb/utils-v2'
import { catchError, map } from 'rxjs/operators'
import * as _ from 'lodash'

const API_END_POINTS = {
  GET_REPORTS_INFO: `/apis/proxies/v8/operationalreports/v1/reportInfo`,
  DOWNLOAD_REPORTS: `/apis/proxies/v8/operationalreports/download`,
  GET_ADMINS: `/apis/proxies/v8/user/v1/search`,
  GET_ADMINS_ACCESSS_DETAILS: `/apis/proxies/v8/operationalreports/`,
  UPDATE_ACCESS: `/apis/proxies/v8/operationalreports/admin/grantaccess`,
  DOWNLOAD_OPS_REPORTS: '/apis/proxies/v8/operationalreports/v2/download',
  DOWNLOAD_OPS_REPORTS_v3: '/apis/proxies/v8/operationalreports/v3/download',
  GET_DEPARTMENT_TYPE: 'apis/proxies/v8/data/v1/system/settings/get/orgTypeConfig',
  ORG_HIERARCHY_ORG_LOOKUP: '/apis/proxies/v8/org/v2/hierarchy/org-lookup',
  FORM_READ: '/apis/v1/form/read',
}
@Injectable({
  providedIn: 'root',
})
export class DownloadReportService {
  baseUrl = this.configSvc.sitePath
  constructor(
    private readonly http: HttpClient,
    private readonly configSvc: ConfigurationsService,
  ) { }

  getReportInfo() {
    return this.http.get<any>(`${API_END_POINTS.GET_REPORTS_INFO}`).pipe(map(res => _.get(res, 'result')))
  }

  downloadReports(): Observable<HttpResponse<Blob>> {
    return this.http.get(`${API_END_POINTS.DOWNLOAD_REPORTS}`, { observe: 'response', responseType: 'blob' })
  }

  getAdminsList(filter: object): Observable<any> {
    return this.http.post<any>(`${API_END_POINTS.GET_ADMINS}`, filter).pipe(map(res => _.get(res, 'result.response')))
  }

  getAccessDetails(readAssessEndPoint: string) {
    return this.http.get<any>(`${API_END_POINTS.GET_ADMINS_ACCESSS_DETAILS}${readAssessEndPoint}`)
      .pipe(map(res => _.get(res, 'result.response')))
  }

  updateAccessToReports(formData: any) {
    return this.http.post<any>(`${API_END_POINTS.UPDATE_ACCESS}`, formData)
  }

  downloadReportsForEachOrgId(rootOrgId: any, data: any[]): Observable<HttpResponse<Blob>[]> {
    const apiCalls = data.filter(item => item?.sbOrgId).map((item: any) => {
      const req = {
        request: {
          childId: rootOrgId === item.sbOrgId ? [] : [item.sbOrgId],
        },
      }
      return this.http.post<Blob>(`${API_END_POINTS.DOWNLOAD_OPS_REPORTS_v3}/${rootOrgId}`, req, {
        responseType: 'blob' as 'json',
        observe: 'response',
      }).pipe(
        catchError((error: HttpErrorResponse) => {
          if (error.status === 500) {
            return of(new HttpResponse({
              status: 404,
              body: { message: 'Report not found for the requested organization' },
            }))
          }
          return of(error)
        })
      )
    })
    if (apiCalls.length > 0) {
      return forkJoin(apiCalls) as Observable<HttpResponse<Blob>[]>
    }
    return of([] as HttpResponse<Blob>[]) as Observable<HttpResponse<Blob>[]>
  }

  downloadReportForOrg(rootOrgId: any, item: any): Observable<any> {
    const req = {
      request: {
        childId: rootOrgId === item.sbOrgId ? [] : [item.sbOrgId],
      },
    }
    return this.http.post(`${API_END_POINTS.DOWNLOAD_OPS_REPORTS_v3}/${rootOrgId}`, req)
  }

  getDepartmentType(): Observable<any> {
    return this.http.get<any>(`${API_END_POINTS.GET_DEPARTMENT_TYPE}`)
  }

  /** Paginated lookup of the orgs under parentOrgId; page is 0 based, query filters by org name */
  orgLookup(parentOrgId: string, page: number, limit: number, query = ''): Observable<any> {
    const req = {
      request: {
        page,
        limit,
        query,
        filters: { parentOrgId },
      },
    }
    return this.http.post<any>(API_END_POINTS.ORG_HIERARCHY_ORG_LOOKUP, req)
  }

  getFormReadForOrgSearch(payload: any) {
    return this.formReadData(payload).pipe(
      map((rData: any) => rData?.result.form.data),
      catchError(() => this.http.get(`${this.configSvc.sitePath}/org-hierarchy.json`).pipe(
        catchError(err => of({ data: null, error: err })),
      )),
    )
  }

  formReadData(request: any): Observable<any> {
    return this.http.post<any>(API_END_POINTS.FORM_READ, request)
  }
}
