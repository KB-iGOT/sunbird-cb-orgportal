import { of, throwError } from 'rxjs'
import * as fileSaver from 'file-saver'
import { FileService } from './upload.service'

jest.mock('file-saver', () => ({ saveAs: jest.fn() }))

describe('FileService', () => {
  let service: FileService
  let http: any
  let matSnackBar: any
  const saveAs: any = (fileSaver as any).saveAs

  const loaderValue = (): boolean => {
    let value = false
    service.isLoading().subscribe((v: boolean) => value = v).unsubscribe()
    return value
  }

  beforeEach(() => {
    jest.clearAllMocks()
    http = {
      get: jest.fn().mockReturnValue(of({})),
      post: jest.fn().mockReturnValue(of({})),
      delete: jest.fn().mockReturnValue(of({})),
    }
    matSnackBar = { open: jest.fn() }
    service = new FileService(http as any, matSnackBar as any)
  })

  it('should create an instance of the service', () => {
    expect(service).toBeTruthy()
    expect(loaderValue()).toBe(false)
  })

  describe('upload', () => {
    it('should post to the v2 bulk upload api when no org is selected', () => {
      const formData = new FormData()
      service.upload('f.csv', formData).subscribe()
      expect(http.post).toHaveBeenCalledWith('/apis/proxies/v8/user/v2/bulkupload', formData)
      expect(loaderValue()).toBe(false)
    })

    it('should post to the v3 bulk upload api with org details when an org is selected', () => {
      const formData = new FormData()
      service.upload('f.csv', formData, { roleId: 'r1', depatName: 'dept' }).subscribe()
      expect(http.post).toHaveBeenCalledWith('/apis/proxies/v8/user/v3/bulkupload?orgId=r1&channel=dept', formData)
    })
  })

  it('uploadNonGovtUser should post to the non govt api', () => {
    const formData = new FormData()
    service.uploadNonGovtUser('f.csv', formData).subscribe()
    expect(http.post).toHaveBeenCalledWith('/apis/proxies/v8/user/nongovt/v1/bulkupload', formData)
  })

  it('download should save the downloaded blob', () => {
    const blob = new Blob(['x'])
    http.get.mockReturnValue(of(blob))
    service.download('/path', 'name.xlsx')
    expect(http.get).toHaveBeenCalledWith('/path', { responseType: 'blob' })
    expect(saveAs).toHaveBeenCalledWith(blob, 'name.xlsx')
  })

  describe('downloadWithDispositionName', () => {
    const response = (body: any, disposition: string | null): any => ({
      body,
      headers: { get: jest.fn().mockReturnValue(disposition) },
    })

    it('should save with the given file name', () => {
      const blob = new Blob(['x'])
      http.get.mockReturnValue(of(response(blob, 'attachment; filename="server.xlsx"')))
      service.downloadWithDispositionName('/path', 'given.xlsx')
      expect(http.get).toHaveBeenCalledWith('/path', { responseType: 'blob', observe: 'response' })
      expect(saveAs).toHaveBeenCalledWith(blob, 'given.xlsx')
      expect(loaderValue()).toBe(false)
    })

    it('should save with the Content-Disposition file name', () => {
      const blob = new Blob(['x'])
      http.get.mockReturnValue(of(response(blob, 'attachment; filename="server.xlsx"')))
      service.downloadWithDispositionName('/path')
      expect(saveAs).toHaveBeenCalledWith(blob, 'server.xlsx')
    })

    it('should fall back to sample.xlsx when the disposition has no file name', () => {
      const blob = new Blob(['x'])
      http.get.mockReturnValue(of(response(blob, 'attachment')))
      service.downloadWithDispositionName('/path')
      expect(saveAs).toHaveBeenCalledWith(blob, 'sample.xlsx')
    })

    it('should fall back to sample.xlsx when there is no disposition header', () => {
      const blob = new Blob(['x'])
      http.get.mockReturnValue(of(response(blob, null)))
      service.downloadWithDispositionName('/path')
      expect(saveAs).toHaveBeenCalledWith(blob, 'sample.xlsx')
    })

    it('should not save when the response has no body', () => {
      http.get.mockReturnValue(of(response(null, null)))
      service.downloadWithDispositionName('/path')
      expect(saveAs).not.toHaveBeenCalled()
    })

    it('should show a snackbar when the download fails', () => {
      http.get.mockReturnValue(throwError(() => ({ status: 500 })))
      service.downloadWithDispositionName('/path')
      expect(matSnackBar.open).toHaveBeenCalledWith('Could not download the file')
    })
  })

  it('downloadReport should save the report as csv', () => {
    http.get.mockReturnValue(of({ report: { data: [65, 66] } }))
    service.downloadReport('id1', 'report.xlsx')
    expect(http.get).toHaveBeenCalledWith('/apis/protected/v8/admin/userRegistration/bulkUploadReport/id1')
    expect(saveAs).toHaveBeenCalledWith(expect.any(Blob), 'report-report.csv')
  })

  it('remove should delete the file and emit the file list', () => {
    const emitted: any[] = []
    service.list().subscribe((list: string[]) => emitted.push(list))
    service.remove('a.csv')
    expect(http.delete).toHaveBeenCalled()
    expect(emitted.length).toBe(1)
  })

  describe('validation', () => {
    it('validateFile should allow csv and xlsx by default', () => {
      expect(service.validateFile('a.csv')).toBe(true)
      expect(service.validateFile('a.XLSX')).toBe(true)
      expect(service.validateFile('a.pdf')).toBe(false)
    })

    it('validateFile should use the given formats', () => {
      expect(service.validateFile('a.xlsx', ['xlsx'])).toBe(true)
      expect(service.validateFile('a.csv', ['xlsx'])).toBe(false)
    })

    it('validateExcelFile should check the mime type', () => {
      expect(service.validateExcelFile('application/vnd.ms-excel')).toBe(true)
      expect(service.validateExcelFile('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')).toBe(true)
      expect(service.validateExcelFile('text/csv')).toBe(false)
    })

    it('validateXlFile should allow xlsx and xls only', () => {
      expect(service.validateXlFile('a.xls')).toBe(true)
      expect(service.validateXlFile('a.xlsx')).toBe(true)
      expect(service.validateXlFile('a.csv')).toBe(false)
    })
  })

  it('getBulkUploadData should resolve the bulk upload data', async () => {
    http.get.mockReturnValue(of({ result: 'data' }))
    const res: any = await service.getBulkUploadData()
    expect(http.get).toHaveBeenCalledWith('/apis/proxies/v8/user/v1/bulkupload')
    expect(res).toEqual({ result: 'data' })
  })

  it('getBulkUploadDataV1 should get the data of the root org', () => {
    service.getBulkUploadDataV1('org1')
    expect(http.get).toHaveBeenCalledWith('/apis/proxies/v8/user/v1/bulkupload/org1')
  })

  it('getBulkApprovalUploadDataV1 should get the approval status', () => {
    service.getBulkApprovalUploadDataV1()
    expect(http.get).toHaveBeenCalledWith('/apis/proxies/v8/workflow/admin/bulkupdate/getstatus')
  })

  it('uploadApproval should post the approval file', () => {
    const formData = new FormData()
    service.uploadApproval('f.csv', formData).subscribe()
    expect(http.post).toHaveBeenCalledWith('/apis/proxies/v8/workflow/admin/v2/bulkupdate/transition', formData)
  })

  describe('designation', () => {
    it('downloadBulkUploadSampleFile should return the sample url', () => {
      expect(service.downloadBulkUploadSampleFile('fw1')).toBe('/apis/proxies/v8/designation/v1/orgMapping/sample/fw1')
    })

    it('bulkUploadDesignation should post the file', () => {
      const formData = new FormData()
      service.bulkUploadDesignation('f.csv', formData, 'fw1', 'org1').subscribe()
      expect(http.post).toHaveBeenCalledWith('/apis/proxies/v8/designation/v1/orgMapping/bulkUpload/org1/fw1', formData)
    })

    it('getBulkDesignationUploadData should get the progress', () => {
      service.getBulkDesignationUploadData('org1')
      expect(http.get).toHaveBeenCalledWith('/apis/proxies/v8/designation/v1/orgMapping/bulkUpload/progress/details/org1')
    })

    it('getBulkDesignationStatus should return the download url', () => {
      expect(service.getBulkDesignationStatus('f.xlsx')).toBe('/apis/proxies/v8/designation/v1/orgMapping/download/f.xlsx')
    })
  })

  describe('competency', () => {
    it('downloadBulkUploadCompetencySampleFile should return the sample url', () => {
      expect(service.downloadBulkUploadCompetencySampleFile('fw1'))
        .toBe('/apis/proxies/v8/organisation/v1/getCompetencyDesignationMappingFile/sample/fw1')
    })

    it('bulkUploadCompetency should post the file', () => {
      const formData = new FormData()
      service.bulkUploadCompetency('f.csv', formData, 'fw1').subscribe()
      expect(http.post)
        .toHaveBeenCalledWith('/apis/proxies/v8/organisation/v1/competencyDesignationMappings/bulkUpload/fw1', formData)
    })

    it('getBulkCompetencyUploadData should get the progress', () => {
      service.getBulkCompetencyUploadData('org1')
      expect(http.get)
        .toHaveBeenCalledWith('/apis/proxies/v8/organisation/v1/competencyDesignationMappings/bulkUpload/progress/details/org1')
    })

    it('getBulkCompetencyStatus should return the download url', () => {
      expect(service.getBulkCompetencyStatus('f.xlsx'))
        .toBe('/apis/proxies/v8/organisation/v1/competencyDesignationMappings/download/f.xlsx')
    })
  })

  describe('bulk user transfer', () => {
    it('downloadSampleBulkUserTransferFile should save the sample file', () => {
      const blob = new Blob(['x'])
      http.get.mockReturnValue(of(blob))
      service.downloadSampleBulkUserTransferFile('sample.xlsx', 'parent1')
      expect(http.get).toHaveBeenCalledWith('/apis/proxies/v8/user/v1/org-migration/sample-file/parent1', { responseType: 'blob' })
      expect(saveAs).toHaveBeenCalledWith(blob, 'sample.xlsx')
    })

    it('uploadBulkUserTransfer should post with the parent id and org id', () => {
      const formData = new FormData()
      service.uploadBulkUserTransfer(formData, { rootOrgId: 'org1' }, { id: 'parent1' }).subscribe()
      expect(http.post).toHaveBeenCalledWith('/apis/proxies/v8/user/v2/org-migration/bulk-upload/parent1?orgId=org1', formData)
      expect(loaderValue()).toBe(false)
    })

    it('uploadBulkUserTransfer should use empty ids when no org data is given', () => {
      const formData = new FormData()
      service.uploadBulkUserTransfer(formData).subscribe()
      expect(http.post).toHaveBeenCalledWith('/apis/proxies/v8/user/v2/org-migration/bulk-upload/?orgId=', formData)
    })

    it('statusOfBulkUserTransfer should get the progress of the org', () => {
      service.statusOfBulkUserTransfer('org1')
      expect(http.get).toHaveBeenCalledWith('/apis/proxies/v8/user/v1/org-migration/bulk-upload/progress/org1')
    })
  })
})
