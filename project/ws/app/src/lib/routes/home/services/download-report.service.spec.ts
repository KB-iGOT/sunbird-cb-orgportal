import { HttpErrorResponse, HttpResponse } from '@angular/common/http'
import { of, throwError } from 'rxjs'
import { DownloadReportService } from './download-report.service'

describe('DownloadReportService', () => {
  let service: any
  let mockHttp: any
  let mockConfigSvc: any

  /** subscribes and returns what the (synchronous) observable emitted */
  const emitted = (observable: any): any => {
    let value: any
    observable.subscribe((res: any) => value = res)
    return value
  }

  beforeEach(() => {
    mockHttp = {
      get: jest.fn().mockReturnValue(of({})),
      post: jest.fn().mockReturnValue(of({})),
    }
    mockConfigSvc = {
      sitePath: 'http://site',
    }
    service = new DownloadReportService(mockHttp, mockConfigSvc)
  })

  it('should create the service with the site path as base url', () => {
    expect(service).toBeTruthy()
    expect(service.baseUrl).toBe('http://site')
  })

  describe('getReportInfo', () => {
    it('should get the report info and return its result', () => {
      mockHttp.get.mockReturnValue(of({ result: { lastModified: '2024-01-01' } }))

      expect(emitted(service.getReportInfo())).toEqual({ lastModified: '2024-01-01' })
      expect(mockHttp.get).toHaveBeenCalledWith('/apis/proxies/v8/operationalreports/v1/reportInfo')
    })
  })

  describe('downloadReports', () => {
    it('should download all reports as a blob response', () => {
      const response = new HttpResponse({ status: 200 })
      mockHttp.get.mockReturnValue(of(response))

      expect(emitted(service.downloadReports())).toBe(response)
      expect(mockHttp.get).toHaveBeenCalledWith('/apis/proxies/v8/operationalreports/download', {
        observe: 'response',
        responseType: 'blob',
      })
    })
  })

  describe('getAdminsList', () => {
    it('should search the users and return the response', () => {
      const filter = { request: { filters: { rootOrgId: 'org1' } } }
      mockHttp.post.mockReturnValue(of({ result: { response: { content: [{ id: 'user1' }] } } }))

      expect(emitted(service.getAdminsList(filter))).toEqual({ content: [{ id: 'user1' }] })
      expect(mockHttp.post).toHaveBeenCalledWith('/apis/proxies/v8/user/v1/search', filter)
    })
  })

  describe('getAccessDetails', () => {
    it('should get the access details of the given end point and return the response', () => {
      mockHttp.get.mockReturnValue(of({ result: { response: [{ userId: 'user1' }] } }))

      expect(emitted(service.getAccessDetails('leader/readaccess'))).toEqual([{ userId: 'user1' }])
      expect(mockHttp.get).toHaveBeenCalledWith('/apis/proxies/v8/operationalreports/leader/readaccess')
    })
  })

  describe('updateAccessToReports', () => {
    it('should post the access grant', () => {
      const formData = { request: { userId: 'user1', reportExpiryDate: '2024-12-31' } }

      service.updateAccessToReports(formData)

      expect(mockHttp.post).toHaveBeenCalledWith('/apis/proxies/v8/operationalreports/admin/grantaccess', formData)
    })
  })

  describe('downloadReportsForEachOrgId', () => {
    const url = '/apis/proxies/v8/operationalreports/v3/download/root1'
    const blobOptions = { responseType: 'blob', observe: 'response' }

    it('should download the root org (no child ids) and the child orgs, skipping items without an org id', () => {
      const rootResponse = new HttpResponse({ status: 200 })
      const childResponse = new HttpResponse({ status: 200 })
      mockHttp.post.mockReturnValueOnce(of(rootResponse)).mockReturnValueOnce(of(childResponse))

      const result = emitted(service.downloadReportsForEachOrgId('root1', [
        { sbOrgId: 'root1' },
        null,
        { sbOrgId: '' },
        { sbOrgId: 'child1' },
      ]))

      expect(result).toEqual([rootResponse, childResponse])
      expect(mockHttp.post).toHaveBeenCalledTimes(2)
      expect(mockHttp.post).toHaveBeenNthCalledWith(1, url, { request: { childId: [] } }, blobOptions)
      expect(mockHttp.post).toHaveBeenNthCalledWith(2, url, { request: { childId: ['child1'] } }, blobOptions)
    })

    it('should turn a 500 error into a "report not found" response', () => {
      mockHttp.post.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 500 })))

      const [response] = emitted(service.downloadReportsForEachOrgId('root1', [{ sbOrgId: 'child1' }]))

      expect(response.status).toBe(404)
      expect(response.body).toEqual({ message: 'Report not found for the requested organization' })
    })

    it('should return any other error as it is', () => {
      const error = new HttpErrorResponse({ status: 403 })
      mockHttp.post.mockReturnValue(throwError(() => error))

      expect(emitted(service.downloadReportsForEachOrgId('root1', [{ sbOrgId: 'child1' }]))).toEqual([error])
    })

    it('should return an empty list without calling the API when no item has an org id', () => {
      expect(emitted(service.downloadReportsForEachOrgId('root1', [{}, null]))).toEqual([])
      expect(mockHttp.post).not.toHaveBeenCalled()
    })
  })

  describe('downloadReportForOrg', () => {
    const url = '/apis/proxies/v8/operationalreports/v3/download/root1'

    it('should download the root org without child ids', () => {
      service.downloadReportForOrg('root1', { sbOrgId: 'root1' })

      expect(mockHttp.post).toHaveBeenCalledWith(url, { request: { childId: [] } })
    })

    it('should download a child org with its id', () => {
      service.downloadReportForOrg('root1', { sbOrgId: 'child1' })

      expect(mockHttp.post).toHaveBeenCalledWith(url, { request: { childId: ['child1'] } })
    })
  })

  describe('getDepartmentType', () => {
    it('should get the org type config', () => {
      service.getDepartmentType()

      expect(mockHttp.get).toHaveBeenCalledWith('apis/proxies/v8/data/v1/system/settings/get/orgTypeConfig')
    })
  })

  describe('orgLookup', () => {
    const url = '/apis/proxies/v8/org/v2/hierarchy/org-lookup'

    it('should post the paginated lookup of the orgs under the parent org', () => {
      const response = { result: { count: 1, organizations: [{ id: 'org1', name: 'Org 1' }] } }
      mockHttp.post.mockReturnValue(of(response))

      expect(emitted(service.orgLookup('parent1', 2, 20, 'health'))).toBe(response)
      expect(mockHttp.post).toHaveBeenCalledWith(url, {
        request: {
          page: 2,
          limit: 20,
          query: 'health',
          filters: { parentOrgId: 'parent1' },
        },
      })
    })

    it('should send an empty query when none is given', () => {
      service.orgLookup('parent1', 0, 50)

      expect(mockHttp.post).toHaveBeenCalledWith(url, {
        request: {
          page: 0,
          limit: 50,
          query: '',
          filters: { parentOrgId: 'parent1' },
        },
      })
    })
  })

  describe('formReadData', () => {
    it('should post the form read request', () => {
      const request = { request: { type: 'page' } }

      service.formReadData(request)

      expect(mockHttp.post).toHaveBeenCalledWith('/apis/v1/form/read', request)
    })
  })

  describe('getFormReadForOrgSearch', () => {
    const payload = { request: { subType: 'mdoOrgHierarchy' } }

    it('should return the form data', () => {
      mockHttp.post.mockReturnValue(of({ result: { form: { data: { mdoOrgHierarchyLevelEnabled: { all: true } } } } }))

      expect(emitted(service.getFormReadForOrgSearch(payload))).toEqual({ mdoOrgHierarchyLevelEnabled: { all: true } })
      expect(mockHttp.post).toHaveBeenCalledWith('/apis/v1/form/read', payload)
      expect(mockHttp.get).not.toHaveBeenCalled()
    })

    it('should return nothing when the form read response is empty', () => {
      mockHttp.post.mockReturnValue(of(null))

      expect(emitted(service.getFormReadForOrgSearch(payload))).toBeUndefined()
    })

    it('should fall back to the org-hierarchy.json of the site when the form read fails', () => {
      const fallback = { mdoOrgHierarchyLevelEnabled: { forOrg: ['org1'] } }
      mockHttp.post.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 500 })))
      mockHttp.get.mockReturnValue(of(fallback))

      expect(emitted(service.getFormReadForOrgSearch(payload))).toBe(fallback)
      expect(mockHttp.get).toHaveBeenCalledWith('http://site/org-hierarchy.json')
    })

    it('should fall back to the org-hierarchy.json when the form read response has no result', () => {
      mockHttp.post.mockReturnValue(of({}))

      service.getFormReadForOrgSearch(payload).subscribe()

      expect(mockHttp.get).toHaveBeenCalledWith('http://site/org-hierarchy.json')
    })

    it('should return the error when the fallback fails too', () => {
      const error = new HttpErrorResponse({ status: 404 })
      mockHttp.post.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 500 })))
      mockHttp.get.mockReturnValue(throwError(() => error))

      expect(emitted(service.getFormReadForOrgSearch(payload))).toEqual({ error, data: null })
    })
  })
})
