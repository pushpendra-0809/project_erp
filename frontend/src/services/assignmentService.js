import apiClient from './apiClient'

const MOCK_STORE_PATH = '/src/data/mock/assignmentMockStore.js'
const MOCK_FILE_DB_PATH = '/src/data/mock/assignmentFileDb.js'
const USE_LOCAL_MOCK = import.meta.env.DEV && import.meta.env.VITE_USE_LOCAL_STUDENT_DATA === 'true'

async function loadMockStore() {
  if (!import.meta.env.DEV || import.meta.env.VITE_USE_LOCAL_STUDENT_DATA !== 'true') return null
  return import(/* @vite-ignore */ MOCK_STORE_PATH)
}

async function loadMockFileDb() {
  if (!import.meta.env.DEV || import.meta.env.VITE_USE_LOCAL_STUDENT_DATA !== 'true') return null
  return import(/* @vite-ignore */ MOCK_FILE_DB_PATH)
}

export async function getFacultyAssignmentsData() {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    const fileDb = await loadMockFileDb()
    if (mockStore?.getMockFacultyAssignmentsData) {
      const result = mockStore.getMockFacultyAssignmentsData()
      if (fileDb?.cleanupOrphanedBinaryFiles && mockStore.getAllReferencedAssignmentFileIds) {
        await fileDb.cleanupOrphanedBinaryFiles(mockStore.getAllReferencedAssignmentFileIds())
      }
      return result
    }
  }
  const response = await apiClient.get('/faculty/assignments')
  return response.data
}

export async function createFacultyAssignment(payload, validatedFile) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    const fileDb = await loadMockFileDb()
    let attachment = null
    if (validatedFile && fileDb?.saveBinaryFile) {
      const fileId = `file-asgn-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
      attachment = await fileDb.saveBinaryFile({
        fileId,
        blob: validatedFile.blob,
        fileName: validatedFile.sanitizedName,
        mimeType: validatedFile.mimeType,
        sizeBytes: validatedFile.sizeBytes,
      })
    }
    return mockStore.createMockAssignment({ ...payload, attachment })
  }

  const formData = new FormData()
  formData.append('payload', JSON.stringify(payload))
  if (validatedFile?.blob) {
    formData.append('attachment', validatedFile.blob, validatedFile.sanitizedName)
  }
  const response = await apiClient.post('/faculty/assignments', formData)
  return response.data
}

export async function updateFacultyAssignment(assignmentId, updates, validatedFile) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    const fileDb = await loadMockFileDb()
    let nextUpdates = { ...updates }
    if (validatedFile && fileDb?.saveBinaryFile) {
      const fileId = `file-asgn-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
      const attachment = await fileDb.saveBinaryFile({
        fileId,
        blob: validatedFile.blob,
        fileName: validatedFile.sanitizedName,
        mimeType: validatedFile.mimeType,
        sizeBytes: validatedFile.sizeBytes,
      })
      nextUpdates = { ...nextUpdates, attachment }
    }
    return mockStore.updateMockAssignment(assignmentId, nextUpdates)
  }

  if (validatedFile?.blob) {
    const formData = new FormData()
    formData.append('payload', JSON.stringify(updates))
    formData.append('attachment', validatedFile.blob, validatedFile.sanitizedName)
    const response = await apiClient.patch(`/faculty/assignments/${assignmentId}`, formData)
    return response.data
  }

  const response = await apiClient.patch(`/faculty/assignments/${assignmentId}`, updates)
  return response.data
}

export async function deleteFacultyAssignment(assignmentId) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    const fileDb = await loadMockFileDb()
    const result = mockStore.deleteMockAssignment(assignmentId)
    if (fileDb?.deleteBinaryFile && result?.removedFileIds?.length) {
      await Promise.all(result.removedFileIds.map((id) => fileDb.deleteBinaryFile(id)))
    }
    return result
  }

  const response = await apiClient.delete(`/faculty/assignments/${assignmentId}`)
  return response.data
}

export async function evaluateStudentSubmission(payload) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.evaluateMockSubmission(payload)
  }

  const response = await apiClient.post(
    `/faculty/assignments/${payload.assignmentId}/evaluate`,
    payload
  )
  return response.data
}

export async function publishAssignmentEvaluations(assignmentId, publish) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    return mockStore.togglePublishMockEvaluations(assignmentId, publish)
  }

  const response = await apiClient.patch(
    `/faculty/assignments/${assignmentId}/publish-evaluations`,
    {
      publish,
    }
  )
  return response.data
}

export async function getStudentAssignmentsList(studentIdentity) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    const fileDb = await loadMockFileDb()
    if (fileDb?.cleanupOrphanedBinaryFiles && mockStore?.getAllReferencedAssignmentFileIds) {
      await fileDb.cleanupOrphanedBinaryFiles(mockStore.getAllReferencedAssignmentFileIds())
    }
    return mockStore.getMockStudentAssignments(studentIdentity)
  }

  const response = await apiClient.get('/student/assignments')
  return response.data
}

export async function submitStudentAssignment({
  assignmentId,
  studentRollNumber,
  studentName,
  section,
  validatedFile,
}) {
  if (USE_LOCAL_MOCK) {
    const mockStore = await loadMockStore()
    const fileDb = await loadMockFileDb()
    const fileId = `file-sub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
    const fileMeta = await fileDb.saveBinaryFile({
      fileId,
      blob: validatedFile.blob,
      fileName: validatedFile.sanitizedName,
      mimeType: validatedFile.mimeType,
      sizeBytes: validatedFile.sizeBytes,
    })

    const result = mockStore.submitMockStudentAssignment({
      assignmentId,
      studentRollNumber,
      studentName,
      section,
      fileMeta,
    })

    if (result?.previousFileId && fileDb?.deleteBinaryFile) {
      await fileDb.deleteBinaryFile(result.previousFileId)
    }
    return result.submission
  }

  const formData = new FormData()
  formData.append('file', validatedFile.blob, validatedFile.sanitizedName)
  const response = await apiClient.post(`/student/assignments/${assignmentId}/submit`, formData)
  return response.data
}

export async function downloadAssignmentBinaryFile(fileMeta) {
  if (!fileMeta?.fileId) {
    throw new Error('No file is attached.')
  }

  let blob
  if (USE_LOCAL_MOCK) {
    const fileDb = await loadMockFileDb()
    const record = await fileDb?.getBinaryFile(fileMeta.fileId)
    blob = record?.blob || null
  } else {
    const response = await apiClient.get(`/assignments/files/${fileMeta.fileId}`, {
      responseType: 'blob',
    })
    blob = response.data
  }

  if (!blob) {
    throw new Error('File binary could not be found in local storage.')
  }

  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = fileMeta.fileName || 'document'
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export async function resetDevAssignmentDemoData() {
  if (!USE_LOCAL_MOCK) return null
  const mockStore = await loadMockStore()
  const fileDb = await loadMockFileDb()
  const resetStore = mockStore?.resetMockAssignmentsStore?.()
  if (fileDb?.clearAllBinaryFiles) {
    await fileDb.clearAllBinaryFiles()
  }
  return resetStore
}
