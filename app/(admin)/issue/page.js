'use client'
import { useState, useCallback } from 'react'
import { useDropzone } from 'react-dropzone'
import API, { issueCertificate } from '@/lib/api'
import toast from 'react-hot-toast'
import { Upload, FileText, CheckCircle, ExternalLink, Copy, X } from 'lucide-react'

export default function IssuePage() {
  const [form, setForm] = useState({
    holderName: '', nim: '', score: '',
    testDate: '', expiryDate: '', institution: 'UIN Alauddin Makassar'
  })

  const [file, setFile] = useState(null)
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState(null)

  const onDrop = useCallback(accepted => {
    if (accepted[0]) setFile(accepted[0])
  }, [])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'application/pdf': ['.pdf'], 'image/*': ['.jpg', '.jpeg', '.png'] },
    maxFiles: 1,
  })

  // ======================
  // TOAST
  // ======================
  const showPendingToast = (certId, name) => {
    toast.custom(() => (
      <div className="max-w-md w-full bg-yellow-50 border border-yellow-300 rounded-xl shadow-lg p-4">
        <p><b>ID:</b> {certId}</p>
        <p><b>Nama:</b> {name}</p>
        <p>Status: Pending</p>
      </div>
    ))
  }

  const showSuccessToast = (certId, name) => {
    toast.custom(() => (
      <div className="max-w-md w-full bg-green-50 border border-green-300 rounded-xl shadow-lg p-4">
        <p><b>ID:</b> {certId}</p>
        <p><b>Nama:</b> {name}</p>
        <p>Status: Issued</p>
      </div>
    ))
  }

  const showFailedToast = (certId) => {
    toast.custom(() => (
      <div className="max-w-md w-full bg-red-50 border border-red-300 rounded-xl shadow-lg p-4">
        <p><b>ID:</b> {certId}</p>
        <p>Status: Failed</p>
      </div>
    ))
  }

  // ======================
  // POLLING (FIX)
  // ======================
  const checkStatus = (certId) => {
    let count = 0

    const interval = setInterval(async () => {
      try {
        const res = await API.get(`/certificates/${certId}`)
        const data = res.data.data || res.data

        count++

        if (data.status === "issued") {
          clearInterval(interval)
          showSuccessToast(certId, data.holderName)
        }

        if (data.status === "failed") {
          clearInterval(interval)
          showFailedToast(certId)
        }

        if (count >= 10) clearInterval(interval)

      } catch (err) {
        clearInterval(interval)
        console.log("Polling error:", err)
      }
    }, 3000)
  }

  // ======================
  // SUBMIT (FIX FIELD)
  // ======================
  const handleSubmit = async (e) => {
    e.preventDefault()

    if (!form.holderName) return toast.error('Nama wajib diisi')
    if (!form.nim) return toast.error('NIM wajib diisi')
    if (!form.score) return toast.error('Skor wajib diisi')
    if (!form.testDate) return toast.error('Tanggal tes wajib diisi')
    if (!form.expiryDate) return toast.error('Tanggal kadaluarsa wajib diisi')

    const formData = new FormData()

    // 🔥 FIX BACKEND FIELD
    formData.append('holderName', form.holderName)
    formData.append('nim', form.nim)
    formData.append('score', form.score)
    formData.append('testDate', form.testDate)
    formData.append('expiryDate', form.expiryDate)
    formData.append('institution', form.institution)

    if (file) formData.append('file', file)

    try {
      setLoading(true)

      const res = await issueCertificate(formData)
      const data = res.data.data || res.data
      const certId = data.certId

      setResult(data)

      showPendingToast(certId, form.holderName)
      checkStatus(certId)

      setForm({
        holderName: '', nim: '', score: '',
        testDate: '', expiryDate: '', institution: 'UIN Alauddin Makassar'
      })

      setFile(null)

    } catch (err) {
      console.log("ERROR ISSUE:", err)
      showFailedToast("UNKNOWN")
    } finally {
      setLoading(false)

      setForm({
        holderName: '', nim: '', score: '',
        testDate: '', expiryDate: '', institution: 'UIN Alauddin Makassar'
      })

      setFile(null)
    }
  }

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text)
    toast.success('Disalin!')
  }

  
  // ======================
  // FORM (UI ASLI KAMU)
  // ======================
  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-900 mb-2">Issue Sertifikat</h1>
      <p className="text-gray-500 mb-8">Terbitkan sertifikat TOEFL ke Blockchain Ethereum Sepolia</p>

      <div className="max-w-2xl mx-auto">
        <form onSubmit={handleSubmit} className="card space-y-5">

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Nama Lengkap *</label>
              <input className="input" placeholder="Nama Peserta"
                value={form.holderName}
                onChange={e => setForm({...form, holderName: e.target.value})} />
            </div>

            <div>
              <label className="label">Nim *</label>
              <input className="input" type="text" placeholder="123456789"
                value={form.nim}
                onChange={e => setForm({...form, nim: e.target.value})} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Skor TOEFL * (0-677)</label>
              <input className="input" type="number" min="0" max="677"
                value={form.score}
                onChange={e => setForm({...form, score:Number(e.target.value)})} />
            </div>

            <div>
              <label className="label">Institusi</label>
              <input className="input"
                value={form.institution}
                onChange={e => setForm({...form, institution: e.target.value})} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Tanggal Tes *</label>
              <input className="input" type="date"
                value={form.testDate}
                onChange={e => setForm({...form, testDate: e.target.value})} />
            </div>

            <div>
              <label className="label">Tanggal Selesai *</label>
              <input className="input" type="date"
                value={form.expiryDate}
                onChange={e => setForm({...form, expiryDate: e.target.value})} />
            </div>
          </div>

          {/* UPLOAD (ASLI) */}
          <div>
            <label className="label">Upload PDF Sertifikat (Opsional)</label>

            <div {...getRootProps()}
              className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-all ${
                isDragActive ? 'border-primary-400 bg-primary-50' : 'border-gray-200 hover:border-primary-300 hover:bg-gray-50'
              }`}>

              <input {...getInputProps()} />

              {file ? (
                <div className="flex items-center justify-center gap-2 text-primary-700">
                  <FileText size={20} />
                  <span className="font-medium text-sm">{file.name}</span>
                  <button type="button" onClick={(e) => {
                    e.stopPropagation()
                    setFile(null)
                  }}>
                    <X size={16} />
                  </button>
                </div>
              ) : (
                <div>
                  <Upload size={24} className="mx-auto text-gray-300 mb-2" />
                  <p className="text-sm text-gray-500">
                    Drag & drop PDF atau klik untuk upload
                  </p>
                  <p className="text-xs text-gray-400 mt-1">
                    PDF, JPG, PNG (maks. 10MB)
                  </p>
                </div>
              )}
            </div>

            {file && (
              <p className="text-xs text-emerald-600 mt-1">
                ✓ QR Code akan di-embed ke dalam PDF ini
              </p>
            )}
          </div>

          <button type="submit" disabled={loading}
            className="btn-primary w-full flex justify-center items-center gap-2">

            {loading ? (
              <>
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                Memproses ke Blockchain...
              </>
            ) : (
              <>Issue Sertifikat ke Blockchain</>
            )}

          </button>

        </form>
      </div>
    </div>
  )
}