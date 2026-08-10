import * as XLSX from 'xlsx'

export interface ParsedEmployeeRow {
  name: string
  email: string
  password: string
  phone?: string
  dob?: string
  gender?: string
  address?: string
  maritalStatus?: string
  externalId?: string
}

// Shared CSV/Excel -> employee-row parser used by both the bulk-upload modal
// (HR Management) and the standalone bulk-import page.
export function parseEmployeeFile(file: File): Promise<ParsedEmployeeRow[]> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()

    reader.onload = (e) => {
      try {
        const data = e.target?.result
        let rows: any[] = []

        if (file.name.endsWith('.csv')) {
          const text = data as string
          const lines = text.split('\n')
          const headers = lines[0].split(',').map((h) => h.trim().toLowerCase())

          for (let i = 1; i < lines.length; i++) {
            if (!lines[i].trim()) continue
            const values = lines[i].split(',').map((v) => v.trim())
            const row: any = {}
            headers.forEach((header, index) => {
              row[header] = values[index] || ''
            })
            rows.push(row)
          }
        } else {
          const workbook = XLSX.read(data, { type: 'array' })
          const worksheet = workbook.Sheets[workbook.SheetNames[0]]
          rows = XLSX.utils.sheet_to_json(worksheet, { defval: '' })
        }

        const employees: ParsedEmployeeRow[] = rows
          .filter((row) => row.name && row.email)
          .map((row) => ({
            name: row.name || row.fullname || row.full_name || '',
            email: row.email || row.email_address || '',
            password: row.password || 'TempPassword123',
            phone: row.phone || row.phonenumber || row.phone_number || undefined,
            dob: row.dob || row.dateofbirth || row.date_of_birth || undefined,
            gender: row.gender || undefined,
            address: row.address || undefined,
            maritalStatus: row.maritalstatus || row.marital_status || undefined,
            externalId: row.externalid || row.external_id || undefined,
          }))

        resolve(employees)
      } catch (err) {
        reject(new Error(`Failed to parse file: ${err instanceof Error ? err.message : 'Unknown error'}`))
      }
    }

    reader.onerror = () => reject(new Error('Failed to read file'))

    if (file.name.endsWith('.csv')) {
      reader.readAsText(file)
    } else {
      reader.readAsArrayBuffer(file)
    }
  })
}
