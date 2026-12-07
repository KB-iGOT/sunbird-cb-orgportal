import { Component, Input, NgZone, OnChanges, OnInit, SimpleChanges } from '@angular/core'
import { FormGroup, Validators } from '@angular/forms'
import { MatSnackBar } from '@angular/material/snack-bar'
import * as _ from 'lodash'
import { DEFAULT_EVENT_CATEGORIES, URL_PATRON, YOUTUBE_URL_PATRON, events } from '../../models/events.model'
import { EventsService } from '../../services/events.service'
import { map, mergeMap } from 'rxjs/operators'
import { environment } from '../../../../../../../../../../../src/environments/environment'
import { HttpErrorResponse } from '@angular/common/http'
import { LoaderService } from '../../../../../../../../../../../src/app/services/loader.service'
import { DatePipe } from '@angular/common'

@Component({
    selector: 'ws-app-event-basic-details',
    templateUrl: './event-basic-details.component.html',
    styleUrls: ['./event-basic-details.component.scss'],
    standalone: false
})
export class EventBasicDetailsComponent implements OnInit, OnChanges {

  //#region (global variables)
  @Input() eventDetails!: FormGroup
  @Input() openMode = 'edit'
  @Input() eventStatus = 'draft'
  @Input() userProfile: any
  @Input() openTab = 'draft'
  @Input() hasCertificateValue = false
  @Input() eventCategoriesList: string[] = DEFAULT_EVENT_CATEGORIES

  minDate = new Date()

  maxTimeToStart = '11:44 pm'
  minTimeToStart: string | null = '12:00 am'
  minTimeToEnd = '12:15 am'
  timeGap = 15
  disableUpload = false
  disableUrl = false
  uploadedVideoDuration: number = 0

  //#endregion

  constructor(
    private matSnackBar: MatSnackBar,
    private eventSvc: EventsService,
    private loaderService: LoaderService,
    private datePipe: DatePipe,
    private ngZone: NgZone,
  ) { }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes.eventDetails) {
      if (this.openTab === 'past') {
        this.minDate = new Date(_.get(this.eventDetails, 'value.startDate'))
      }
      const startTime = _.get(this.eventDetails, 'controls.startTime.value')
      if (startTime) {
        const convertedStartTime = this.convertTo12HourFormat(startTime)
        this.eventDetails.controls.startTime.patchValue(convertedStartTime)
        if (this.openMode === 'edit' && this.openTab !== 'past') {
          setTimeout(() => {
            const resetEndTime = false
            this.generatMinTimeToEnd(convertedStartTime, resetEndTime)
          }, 100)
        }
      }

      const endTime = _.get(this.eventDetails, 'controls.endTime.value')
      if (endTime) {
        this.eventDetails.controls.endTime.patchValue(this.convertTo12HourFormat(endTime))
      }

      if (_.get(this.eventDetails, 'value.startDate') && this.openMode === 'edit' && this.openTab !== 'past') {
        this.checkMinTimeToStart(_.get(this.eventDetails, 'value.startDate'))
      }

      if (_.get(this.eventDetails, 'value.registrationLink') && _.get(this.eventDetails, 'value.registrationLink') !== '') {
        this.disableUpload = true
      } else if (_.get(this.eventDetails, 'value.recoredEventUrl') && _.get(this.eventDetails, 'value.recoredEventUrl').length) {
        this.disableUrl = true
      }
    }
  }

  convertTo12HourFormat(timeWithTimezone: string): string {
    const time = timeWithTimezone.split('+')[0]
    const [hours, minutes] = time.split(':')
    let hour = parseInt(hours)
    let period = 'AM'
    if (hour >= 12) {
      period = 'PM'
      if (hour > 12) {
        hour -= 12
      }
    } else if (hour === 0) {
      hour = 12
    }
    const formattedTime = `${hour}:${minutes} ${period}`
    return formattedTime
  }

  ngOnInit(): void {
    if (this.eventDetails) {
      this.applyEventTypeRules(this.edf?.typeofEvent?.value)
    }
    if (this.eventDetails && this.eventDetails.controls && this.openMode === 'edit' && this.openTab !== 'past') {
      if (this.eventDetails.controls.typeofEvent) {
        this.eventDetails.controls.typeofEvent.valueChanges.subscribe((type: string) => {
          this.applyEventTypeRules(type)
        })
      }
      if (this.eventDetails.controls.startDate) {
        this.eventDetails.controls.startDate.valueChanges.subscribe((date) => {
          this.checkMinTimeToStart(date)
        })
      }
      if (this.eventDetails.controls.startTime) {
        this.eventDetails.controls.startTime.valueChanges.subscribe((time) => {
          this.generatMinTimeToEnd(time)
        })
      }
      if (this.eventDetails.controls.registrationLink && this.openTab !== 'past') {
        this.eventDetails.controls.registrationLink.valueChanges.subscribe((url) => {
          if (url && url !== '') {
            if (this.disableUpload === false) {
              this.disableUpload = true
              this.eventDetails.controls.recoredEventUrl.patchValue('')
              this.eventDetails.controls.recoredEventUrl.clearValidators()
              const urlPattern = this.edf?.typeofEvent?.value?.toLowerCase() === 'record' ? YOUTUBE_URL_PATRON : URL_PATRON
              this.eventDetails.controls.registrationLink.setValidators([Validators.required, Validators.pattern(urlPattern)])
              this.eventDetails.controls.recoredEventUrl.updateValueAndValidity()
              this.eventDetails.controls.registrationLink.updateValueAndValidity()
            }
          } else {
            this.disableUpload = false
          }
        })
      }
    }

  }

  applyEventTypeRules(type: string) {
    const typeOfEvent = (type || '').toString().toLowerCase()
    if (typeOfEvent === 'live') {
      this.timeGap = 30
      this.maxTimeToStart = '11:29 pm'
    } else {
      this.timeGap = 15
      this.maxTimeToStart = '11:44 pm'
    }
    if (this.openMode === 'edit' && this.openTab !== 'past' && this.edf) {
      if (typeOfEvent === 'live') {
        this.edf.maxEnrolments?.setValidators([Validators.required, Validators.min(10), Validators.max(10000)])
        this.edf.registrationLink?.clearValidators()
      } else {
        this.edf.maxEnrolments?.setValidators([Validators.min(10), Validators.max(10000)])
        if (!this.disableUrl) {
          this.edf.registrationLink?.setValidators([Validators.required, Validators.pattern(URL_PATRON)])
        }
      }
      this.edf.maxEnrolments?.updateValueAndValidity()
      this.edf.registrationLink?.updateValueAndValidity()
    }
  }

  get edf() {
    return this.eventDetails?.controls
  }

  get isCertificateVisible(): boolean {
    const openTab = (this.openTab || '').toLowerCase()
    const status = (this.eventStatus || '').toLowerCase()
    if (openTab === 'rejected' || status === 'rejected') {
      return true
    }
    if (openTab === 'past' || openTab === 'cancelled' || openTab === 'pending-approval') {
      return this.hasCertificateValue
    }
    if (openTab === 'upcoming' || openTab === 'draft' || status === 'draft') {
      return this.openMode === 'edit' || (this.openMode === 'view' && this.hasCertificateValue)
    }
    return false
  }

  get isCertificateEditable(): boolean {
    const certificateRequiredControl = this.eventDetails?.get('certificateRequired')
    return this.openMode === 'edit' && !!certificateRequiredControl && !certificateRequiredControl.disabled
  }

  onCertificateToggle(checked: boolean) {
    const certificateRequiredControl = this.eventDetails?.get('certificateRequired')
    if (certificateRequiredControl && this.isCertificateEditable) {
      certificateRequiredControl.setValue(checked ? 'yes' : 'no')
    }
  }

  checkMinTimeToStart(selectedDate: any) {
    const todayFormatted = this.datePipe.transform(new Date(), 'yyyy-MM-dd')
    const inputDateFormatted = this.datePipe.transform(selectedDate, 'yyyy-MM-dd')
    if (todayFormatted === inputDateFormatted) {
      this.generatMinTimeToStart()
    } else {
      this.minTimeToStart = '12:00 am'
    }
  }

  generatMinTimeToStart() {
    const formattedTime = this.datePipe.transform(new Date(), 'h:mm a')
    this.minTimeToStart = formattedTime
    if (_.get(this.eventDetails, 'controls.startTime.value')) {
      if (this.isTimeLessThanNow(_.get(this.eventDetails, 'controls.startTime.value'))) {
        this.eventDetails.controls.startTime.patchValue('')
        this.eventDetails.controls.endTime.patchValue('')
      }
    }
  }

  isTimeLessThanNow(givenTime: string): boolean {
    const datePipe = new DatePipe('en-US')
    const currentTime = datePipe.transform(new Date(), 'h:mm a') as string
    const currentMinutes = this.timeToMinutes(currentTime)
    const givenMinutes = this.timeToMinutes(givenTime)

    return givenMinutes < currentMinutes
  }

  timeToMinutes(time: string): number {
    const [timePart, period] = time.split(' ')
    const [hours, minutes] = timePart.split(':').map(Number)

    let totalMinutes = hours % 12 * 60 + minutes // Convert to 24-hour format
    if (period === 'PM') {
      totalMinutes += 12 * 60 // Add 12 hours if PM
    }

    return totalMinutes
  }

  generatMinTimeToEnd(time: string, resetEndTime = true) {
    if (!time || !time.trim()) {
      return
    }
    let [timePart, period] = time.split(' ')
    let [hours, minutes] = timePart.split(':').map(Number)
    if (isNaN(hours) || isNaN(minutes)) {
      return
    }
    minutes = minutes + (this.uploadedVideoDuration > this.timeGap ? this.uploadedVideoDuration : this.timeGap)
    while (minutes >= 60) {
      minutes -= 60
      hours += 1
    }
    if (hours > 12) {
      hours -= 12
      period = 'PM'
    }
    if (hours === 12 && minutes === 0) {
      period = period === 'AM' ? 'PM' : 'AM'
    }
    const formattedTime = `${hours}:${minutes < 10 ? '0' + minutes : minutes} ${period}`
    this.minTimeToEnd = formattedTime
    if (this.eventDetails.controls.startTime && resetEndTime) {
      setTimeout(() => {
        this.eventDetails.controls.endTime.patchValue(this.minTimeToEnd)
      }, 10)
    }
  }

  get appIconName(): string {
    let name = ''
    const appiconurl = _.get(this.eventDetails, 'controls.appIcon.value', '')
    if (appiconurl) {
      const urlSplit = appiconurl.split('_')
      if (urlSplit.length > 0) {
        name = urlSplit[urlSplit.length - 1]
      }
    }
    return name
  }

  get uploadedVideoName(): string {
    let name = ''
    const uploadedVideoUrl = _.get(this.eventDetails, 'value.recoredEventUrl', '')
    if (uploadedVideoUrl !== '') {
      const urlSplit = uploadedVideoUrl.split('_')
      if (urlSplit.length > 0) {
        name = urlSplit[urlSplit.length - 1]
      }
    }
    return name
  }

  get disableSchedule(): boolean {
    if (this.openTab === 'past' || this.openTab === 'upcoming' ||
      (this.eventStatus === 'live' && (this.openTab === 'draft' || this.openTab === 'rejected'))) {
      return true
    }
    return false
  }

  removeFile(item = 'appIcon') {
    if (item === 'appIcon' && this.eventDetails.controls.appIcon) {
      this.eventDetails.controls.appIcon.patchValue('')
      this.eventDetails.controls.appIcon.updateValueAndValidity()
    } else if (item === 'uploadedVideo' && this.eventDetails.controls.recoredEventUrl) {
      this.uploadedVideoDuration = 0
      if (this.eventDetails.controls && this.eventDetails.controls.startTime && this.eventDetails.controls.endTime && this.openTab !== 'past') {
        this.eventDetails.controls.startTime.patchValue('')
        this.eventDetails.controls.startTime.updateValueAndValidity()
        this.eventDetails.controls.endTime.patchValue('')
        this.eventDetails.controls.endTime.updateValueAndValidity()
      }
      this.eventDetails.controls.recoredEventUrl.patchValue('')
      this.eventDetails.controls.recoredEventUrl.updateValueAndValidity()
      if (this.openTab !== 'past') {
        const urlPattern = this.edf?.typeofEvent?.value?.toLowerCase() === 'record' ? YOUTUBE_URL_PATRON : URL_PATRON
        this.eventDetails.controls.registrationLink.setValidators([Validators.required, Validators.pattern(urlPattern)])
        this.eventDetails.controls.registrationLink.updateValueAndValidity()
        this.eventDetails.controls.registrationLink.enable()
        this.disableUrl = false
      }
    }
  }

  onFileSelected(files: any) {
    let imagePath: any = ''
    if (files.length === 0) {
      return
    }
    const mimeType = files[0].type
    if (!mimeType.startsWith('image/')) {
      this.openSnackBar('Only images are supported')
      return
    }
    const reader = new FileReader()
    imagePath = files[0]
    if (imagePath && imagePath.size > events.IMAGE_MAX_SIZE) {
      this.openSnackBar('Selected image size is more than 500KB.')
      imagePath = ''
      return
    }
    reader.readAsDataURL(files[0])
    this.saveImage(imagePath)
  }

  saveImage(imagePath: any, mediaType = 'image') {
    if (imagePath) {
      const org = []
      const createdforarray: any[] = []
      createdforarray.push(_.get(this.userProfile, 'rootOrgId', ''))
      org.push(_.get(this.userProfile, 'departmentName', ''))

      const request: any = {
        request: {
          content: {
            name: 'image asset',
            creator: _.get(this.userProfile, 'userName', ''),
            createdBy: _.get(this.userProfile, 'userId', ''),
            code: 'image asset',
            mimeType: imagePath.type,
            mediaType: 'image',
            contentType: 'Asset',
            primaryCategory: 'Asset',
            organisation: org,
          },
        },
      }
      if (!this.eventSvc.isBharatKalpCategory(this.edf?.eventCategory?.value)) {
        request.request.content.createdFor = createdforarray
      }
      this.loaderService.changeLoaderState(true)
      this.eventSvc.createContent(request).pipe(mergeMap((res: any) => {
        const contentID = _.get(res, 'result.identifier')
        const formData: FormData = new FormData()
        formData.append('data', imagePath)
        if (contentID) {
          return this.eventSvc.uploadContent(contentID, formData).pipe(map((fdata: any) => {
            return _.get(fdata, 'result.artifactUrl', '')
          }))
        } else {
          throw new Error('Something went wrong please try again')
        }
      })).subscribe({
        next: res => {
          this.loaderService.changeLoaderState(false)
          if (res) {
            const createdUrl = res
            const urlToReplace = 'https://storage.googleapis.com/igot'//https://portal.dev.karmayogibharat.net
            let appIcon = createdUrl
            if (createdUrl.startsWith(urlToReplace)) {
              const urlSplice = createdUrl.slice(urlToReplace.length).split('/')
              appIcon = `${environment.domainName}assets/public/${urlSplice.slice(1).join('/')}`
            }
            if (mediaType === 'image') {
              if (this.eventDetails.controls.appIcon) {
                this.eventDetails.controls.appIcon.patchValue(appIcon)
                this.eventDetails.controls.appIcon.updateValueAndValidity()
              }
            } else {
              if (this.eventDetails.controls.recoredEventUrl) {
                this.eventDetails.controls.recoredEventUrl.patchValue(appIcon)
                this.eventDetails.controls.recoredEventUrl.setValidators([Validators.required])
                this.eventDetails.controls.registrationLink.disable()
                this.eventDetails.controls.registrationLink.patchValue('')
                this.eventDetails.controls.registrationLink.clearValidators()
                this.eventDetails.controls.recoredEventUrl.updateValueAndValidity()
                this.eventDetails.controls.registrationLink.updateValueAndValidity()
                this.disableUrl = true
              }
            }
          }
        },
        error: (error: HttpErrorResponse) => {
          this.loaderService.changeLoaderState(false)
          const errorMessage = _.get(error, 'error.message', 'Something went wrong please try again')
          this.openSnackBar(errorMessage)
        }
      })
    }
  }

  preventDefaultCDK(event: DragEvent, isEneter = ''): void {
    event.preventDefault()
    event.stopPropagation()
    if (isEneter) {
      const dropArea = event.target as HTMLElement
      dropArea.style.opacity = isEneter === 'enter' ? '0.5' : '1'
    }
  }

  onDrop(event: DragEvent): void {
    this.preventDefaultCDK(event, 'leave')

    const files = event.dataTransfer?.files
    if (files) {
      this.onVideoSelected(files)
    }
  }

  onVideoSelected(files: any) {
    let videoPath: any = ''
    if (files.length === 0) {
      return
    }
    const mimeType = files[0].type
    if (!mimeType.startsWith('video/')) {
      this.openSnackBar('Only video files are supported')
      return
    }
    videoPath = files[0]

    const MAX_VIDEO_SIZE = 1024 * 1024 * 1024

    if (videoPath.size > MAX_VIDEO_SIZE) {
      this.openSnackBar('Selected video size exceeds the 400MB limit')
      videoPath = ''
      return
    }
    if (this.openTab !== 'past') {
      this.getVideoDuration(videoPath)
    }
    const mediaType = 'video'
    this.saveImage(videoPath, mediaType)
  }

  private getVideoDuration(file: File): void {
    const videoURL = URL.createObjectURL(file as Blob)
    const video = document.createElement('video')
    video.preload = 'metadata'

    video.onloadedmetadata = () => {
      this.ngZone.run(() => {
        const videoDuration = video.duration
        const minutes = videoDuration / 60
        this.uploadedVideoDuration = Math.ceil(minutes)
        this.getMaxTimeToStart()
        if (this.eventDetails.controls && this.eventDetails.controls.startTime && this.eventDetails.controls.endTime) {
          this.eventDetails.controls.startTime.patchValue('')
          this.eventDetails.controls.startTime.updateValueAndValidity()
          this.eventDetails.controls.endTime.patchValue('')
          this.eventDetails.controls.endTime.updateValueAndValidity()
        }

        URL.revokeObjectURL(videoURL)
      })
    }
    video.src = videoURL
  }

  getMaxTimeToStart() {
    const minutesToSubtract = this.uploadedVideoDuration > this.timeGap ? this.uploadedVideoDuration : this.timeGap
    const startHour = 23
    const startMinute = 59
    const startTotalMinutes = startHour * 60 + startMinute
    const endTotalMinutes = startTotalMinutes - minutesToSubtract

    const endHour24 = Math.floor(endTotalMinutes / 60)
    const endMinute = endTotalMinutes % 60

    const endHour12 = endHour24 % 12
    const period = endHour24 >= 12 ? 'PM' : 'AM'

    // 12:00 PM is represented as 12, not 0
    const formattedEndHour = endHour12 === 0 ? 12 : endHour12
    const formattedTime = `${formattedEndHour}:${endMinute.toString().padStart(2, '0')} ${period}`

    this.maxTimeToStart = formattedTime
  }


  showValidationMsg(controlName: string, validationType: string): Boolean {
    let showMsg = false
    const control = _.get(this.eventDetails, `controls.${controlName}`)
    if (control && control.touched && control.invalid && control.hasError(validationType)) {
      showMsg = true
    }
    return showMsg
  }


  private openSnackBar(message: string) {
    this.matSnackBar.open(message)
  }

  allowNumbers(event: KeyboardEvent): void {
    const allowedKeys = ['Backspace', 'ArrowLeft', 'ArrowRight', 'Tab', 'Delete']
    if (allowedKeys.indexOf(event.key) !== -1) {
      return
    }
    // Allow only single digit keys 0-9
    if (!/^[0-9]$/.test(event.key)) {
      event.preventDefault()
    }
  }

  onPasteNumber(event: ClipboardEvent): void {
    const paste = event.clipboardData ? event.clipboardData.getData('text') : ''
    if (!/^[0-9]+$/.test(paste)) {
      event.preventDefault()
    }
  }

  checkIfSCEvent(): boolean {
    return this.edf?.typeofEvent?.value?.toLowerCase() === 'live'
  }

  get checkIfLiveEvent() {
    if ((this.openTab === 'draft' || this.openTab?.toLowerCase() === 'rejected' || this.openTab?.toLowerCase() === 'upcoming') && this.eventStatus?.toLowerCase() === 'live') {
      return true
    }
    return false
  }

}
