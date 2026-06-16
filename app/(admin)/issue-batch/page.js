'use client'
import { useState } from 'react'
import { issueBatch, embedCertificatePDF } from '@/lib/api'
import toast from 'react-hot-toast'
import { Plus, Trash2, Send, UploadCloud, FileText } from 'lucide-react'


// ======================
// FORMAT DATE
// ======================
const formatDate = (val) => {
  if (!val) return ''

  const d = new Date(val)

  if (isNaN(d)) return ''

  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

// ======================
// PARSE FILE
// ======================
async function parseFile(file) {
  return new Promise((resolve, reject) => {
    const ext = file.name.split('.').pop().toLowerCase()

    if (ext === 'csv') {
      const reader = new FileReader()
      reader.onload = (e) => {
        const lines = e.target.result.trim().split('\n').filter(Boolean)
        const headers = lines[0].split(',').map(h => h.trim())

        const rows = lines.slice(1).map(line => {
          const vals = line.split(',').map(v => v.trim())
          const obj = {}
          headers.forEach((h, i) => obj[h] = vals[i] || '')

          return {
            id: Date.now() + Math.random(),
            holderName: obj["NAMA"] || '',
            nim: obj["NIM"] || '',
            score: Number(obj["SKOR"] || 0),
            testDate: formatDate(obj["START DATE"]),
            expiryDate: formatDate(obj["UNTIL"]),
            institution: 'UIN Alauddin Makassar',
            pdfFile: null
          }
        })

        resolve(rows)
      }
      reader.readAsText(file)

    } else if (ext === 'xlsx' || ext === 'xls') {
      const reader = new FileReader()
      reader.onload = async (e) => {
        try {
          const XLSX = await import('xlsx')
          const wb = XLSX.read(e.target.result, { type: 'array' })
          const ws = wb.Sheets[wb.SheetNames[0]]
          const data = XLSX.utils.sheet_to_json(ws, { raw: false })

          const rows = data.map(row => ({
            id: Date.now() + Math.random(),
            holderName: row["NAMA"] || '',
            nim: row["NIM"] || '',
            score: Number(row["SKOR"] || 0),
            testDate: formatDate(row["START DATE"]),
            expiryDate: formatDate(row["UNTIL"]),
            institution: 'UIN Alauddin Makassar',
            pdfFile: null
          }))

          resolve(rows)
        } catch (err) {
          reject(err)
        }
      }
      reader.readAsArrayBuffer(file)

    } else {
      reject(new Error('Format tidak didukung'))
    }
  })
}

// ======================
// EMPTY ROW
// ======================
const emptyRow = () => ({
  id: Date.now(),
  holderName: '',
  nim: '',
  score: '',
  testDate: '',
  expiryDate: '',
  institution: 'UIN Alauddin Makassar',
  pdfFile: null
})

// ======================
// COMPONENT
// ======================
export default function BatchIssuePage() {
  const [rows, setRows] = useState([emptyRow()])
  const [loading, setLoading] = useState(false)
  const [mode, setMode] = useState('manual')
  const [file, setFile] = useState(null)

  const handleUpload = async (e) => {
    const f = e.target.files[0]
    if (!f) return

    setFile(f)

    try {
      const data = await parseFile(f)
      setRows(data)
      toast.success('File berhasil dimuat')
    } catch (err) {
      toast.error('Gagal membaca file')
    }
  }

  const addRow = () => setRows(prev => [...prev, emptyRow()])
  const removeRow = (id) => setRows(prev => prev.filter(r => r.id !== id))

  const updateRow = (id, field, value) => {
    setRows(prev => prev.map(r => r.id === id ? { ...r, [field]: value } : r))
  }

  // ======================
  // UPLOAD PDF PER ROW
  // ======================
  const handlePdfUpload = (id, file) => {
    setRows(prev =>
      prev.map(r =>
        r.id === id ? { ...r, pdfFile: file } : r
      )
    )
  }

  // ======================
// EMBED QR (NEW 🔥)
// ======================
const handleEmbed = async (file, certId) => {
  const formData = new FormData()
  setRows(prev =>
    prev.map(r =>
      r.certId === certId ? { ...r, embedded: true } : r
    )
  )
  formData.append('file', file)
  formData.append('certId', certId)

  try {
    toast.loading('Embedding QR...', { id: certId })

    const res = await embedCertificatePDF(formData)

    toast.success('PDF siap!', { id: certId })

    // update state (opsional nanti kita pakai)
  } catch (err) {
    toast.error('Gagal embed', { id: certId })
  }
}
  // ======================
  // SUBMIT
  // ======================
  const handleSubmit = async () => {
    const invalid = rows.some(r =>
      !r.holderName || !r.nim || !r.score || !r.testDate || !r.expiryDate
    )

    if (invalid) {
      toast.error('Lengkapi semua field')
      return
    }

    try {
      setLoading(true)

      const certificates = rows.map(({ id, pdfFile, ...rest }) => rest)

      // NOTE: pdfFile belum dikirim (nanti step backend/IPFS)
      //await issueBatch({ certificates })
      const res = await issueBatch({ certificates })
      const issued = res.data.data.certificates || res.data.certificates

      // Simpan certId ke row
      setRows(prev => prev.map((r, i) => ({
        ...r,
        certId: issued[i].certId || null
      })))

      toast.success(`${rows.length} sertifikat berhasil diterbitkan`)
    } catch (err) {
      toast.error('Gagal issue')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="max-w-6xl mx-auto">

      {/* HEADER */}
      <h1 className="text-2xl font-bold text-gray-900 mb-2">
        Batch Issue Sertifikat
      </h1>
      <p className="text-gray-500 mb-6">
        Terbitkan banyak sertifikat sekaligus dengan 1 transaksi blockchain
      </p>

      {/* INFO */}
      <div className="mb-4 bg-blue-50 border border-blue-100 rounded-lg p-4">
        <p className="text-sm text-blue-800">
          <strong>💡 Keunggulan Merkle Tree:</strong> Semua sertifikat dalam batch ini akan memiliki 1 Merkle Root dalam 1 transaksi blockchain.
        </p>
      </div>

      {/* CARD */}
      <div className="bg-white border rounded-xl p-6 shadow-sm">

        {/* MODE */}
        <div className="flex gap-2 mb-6">
          <button
            onClick={() => setMode('manual')}
            className={`px-4 py-2 rounded-lg text-sm ${
              mode === 'manual'
                ? 'bg-gray-800 text-white'
                : 'bg-gray-100 text-gray-600'
            }`}
          >
            ✏️ Input Manual
          </button>

          <button
            onClick={() => setMode('upload')}
            className={`px-4 py-2 rounded-lg text-sm ${
              mode === 'upload'
                ? 'bg-blue-600 text-white'
                : 'bg-gray-100 text-gray-600'
            }`}
          >
            📊 Upload Excel/CSV
          </button>
        </div>

        {/* UPLOAD */}
        {mode === 'upload' && (
          <div className="border-2 border-dashed border-gray-300 rounded-xl p-6 text-center mb-6">

            <input
              type="file"
              accept=".csv,.xlsx,.xls"
              onChange={handleUpload}
              id="uploadFile"
              className="hidden"
            />

            <label
              htmlFor="uploadFile"
              className="cursor-pointer inline-flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700"
            >
              <UploadCloud size={16} />
              Upload Excel/CSV
            </label>

            {file && (
              <div className="mt-4 bg-gray-50 p-3 rounded-lg flex justify-between items-center">
                <span className="text-sm text-gray-700 truncate">
                  📄 {file.name}
                </span>
                <button onClick={() => setFile(null)} className="text-red-500">
                  ✕
                </button>
              </div>
            )}

            {rows.length > 0 && (
              <p className="text-green-600 text-sm mt-3">
                ✔ {rows.length} baris siap diproses
              </p>
            )}
          </div>
        )}

        {/* TABLE */}
        <div className="overflow-x-auto">
          <table className="w-full text-sm border rounded-lg overflow-hidden">
            <thead className="bg-gray-50">
              <tr>
                <th className="p-2 border">No</th>
                <th className="p-2 border">Nama</th>
                <th className="p-2 border">NIM</th>
                <th className="p-2 border">Skor</th>
                <th className="p-2 border">Tgl Tes</th>
                <th className="p-2 border">Tgl Selesai</th>
                <th className="p-2 border">PDF</th>
                <th className="p-2 border"></th>
              </tr>
            </thead>

            <tbody>
              {rows.map((row, idx) => (
                <tr key={row.id} className="hover:bg-gray-50">
                  <td className="p-2 border text-center text-gray-400">
                    {idx + 1}
                  </td>

                  {['holderName', 'nim', 'score', 'testDate', 'expiryDate'].map(field => (
                    <td key={field} className="p-2 border">
                      <input
                        className="w-full border rounded px-2 py-1 text-xs"
                        type={field === 'score' ? 'number' : field.includes('Date') ? 'date' : 'text'}
                        value={row[field]}
                        onChange={e => updateRow(row.id, field, e.target.value)}
                      />
                    </td>
                  ))}

                  {/* PDF UPLOAD */}
                  <td className="p-2 border text-center">
                    <label className="cursor-pointer">
                      <input
                        type="file"
                        accept="application/pdf"
                        className="hidden"
                        onChange={(e) => {
                           const file = e.target.files[0]
                         if (!file) return
                          setRows(prev =>
                          prev.map(r =>
                            r.id === row.id ? { ...r, pdfFile: file } : r
                          )
                        )
                         if (row.certId) {
                          handleEmbed(file, row.certId)
                        } else {
                          toast.error('Issue dulu sebelum embed')
             }
}}  
                      />
                      <div className="flex flex-col items-center text-blue-600 hover:text-blue-800">
                        <FileText size={18} />
                        <span className="text-[10px]">
                          {row.embedded ? '✔ Done' : row.certId ? 'Embed' : 'Upload'}
                        </span>
                      </div>
                    </label>
                  </td>

                  {/* DELETE */}
                  <td className="p-2 border text-center">
                    <button onClick={() => removeRow(row.id)}>
                      <Trash2 size={16} className="text-red-500" />
                    </button>
                  </td>

                  {/* hidden institution */}
                  <input type="hidden" value={row.institution} />
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* ACTION */}
        <div className="flex justify-between items-center mt-6">
          <button
            onClick={addRow}
            className="px-4 py-2 bg-gray-100 hover:bg-gray-200 rounded text-sm flex items-center gap-1"
            color="blue"
          >
            <Plus size={16} /> Tambah Baris
          </button>

          <button
            onClick={handleSubmit}
            disabled={loading}
            className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded flex items-center gap-2"
          >
            <Send size={16} />
            {loading ? 'Processing...' : `Issue ${rows.length} Sertifikat`}
          </button>
        </div>

      </div>
    </div>
  )
}