import * as mammoth from 'mammoth'
import * as pdfjsLib from 'pdfjs-dist'
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { parseDocumentApi } from './api'

// Configure worker for pdfjs using Vite's local bundled URL
try {
  if (typeof window !== 'undefined') {
    pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl
  }
} catch (e) {
  console.warn('PDF.js worker initialization error:', e)
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const res = reader.result as string
      const base64 = res.includes(',') ? res.split(',')[1] : res
      resolve(base64)
    }
    reader.onerror = err => reject(err)
    reader.readAsDataURL(file)
  })
}

function cleanText(raw: string): string {
  return raw
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F-\x9F\uFFFD]/g, ' ')
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

/**
 * Extracts plain text from TXT, MD, DOCX, and PDF documents.
 * Employs client-side PDF.js and Mammoth, backed by a resilient server-side parser.
 * Never outputs encrypted or raw binary stream characters.
 */
export async function parseDocumentText(file: File, token?: string): Promise<string> {
  const fileName = file.name.toLowerCase()

  // 1. Plain text / Markdown
  if (file.type.includes('text') || fileName.endsWith('.txt') || fileName.endsWith('.md')) {
    const text = await file.text()
    return cleanText(text)
  }

  // 2. Microsoft Word (.docx, .doc)
  if (fileName.endsWith('.docx') || fileName.endsWith('.doc')) {
    try {
      const arrayBuffer = await file.arrayBuffer()
      const result = await mammoth.extractRawText({ arrayBuffer })
      const text = cleanText(result.value || '')
      if (text.length > 10) {
        return text
      }
    } catch (err) {
      console.warn('Client-side Word extraction failed, falling back to server:', err)
    }

    // Server fallback for Word
    try {
      const base64 = await fileToBase64(file)
      const res = await parseDocumentApi(file.name, base64, token)
      if (res.text && res.text.length > 10) {
        return cleanText(res.text)
      }
    } catch (err) {
      console.warn('Server-side Word extraction failed:', err)
    }

    throw new Error(`Could not extract text from "${file.name}". Please ensure it is a valid Word document or paste the text directly.`)
  }

  // 3. PDF Document (.pdf)
  if (fileName.endsWith('.pdf') || file.type.includes('pdf')) {
    // Attempt A: Client-side PDF.js extraction with local worker
    try {
      const arrayBuffer = await file.arrayBuffer()
      const loadingTask = pdfjsLib.getDocument({
        data: arrayBuffer,
        useSystemFonts: true
      })
      const pdf = await loadingTask.promise
      const textParts: string[] = []

      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i)
        const textContent = await page.getTextContent()
        const lines: string[] = []
        let currentLine: string[] = []
        let lastY: number | null = null

        for (const rawItem of textContent.items as any[]) {
          const str: string = rawItem?.str ?? ''
          const y: number | null = Array.isArray(rawItem?.transform) ? rawItem.transform[5] : null

          if (lastY !== null && y !== null && Math.abs(y - lastY) > 2) {
            const lineText = currentLine.join(' ').replace(/\s+/g, ' ').trim()
            if (lineText) lines.push(lineText)
            currentLine = []
          }

          if (str.trim()) {
            currentLine.push(str.trim())
          }

          if (y !== null) {
            lastY = y
          }

          if (rawItem?.hasEOL) {
            const lineText = currentLine.join(' ').replace(/\s+/g, ' ').trim()
            if (lineText) lines.push(lineText)
            currentLine = []
            lastY = null
          }
        }

        const tail = currentLine.join(' ').replace(/\s+/g, ' ').trim()
        if (tail) lines.push(tail)

        const pageText = lines.join('\n')
        if (pageText.trim()) {
          textParts.push(pageText)
        }
      }

      const fullText = cleanText(textParts.join('\n\n'))
      if (fullText.length > 15) {
        return fullText
      }
    } catch (err) {
      console.warn('Client-side PDF extraction failed, trying server parser:', err)
    }

    // Attempt B: Server-side PDF parser (uses pdf-parse in Node.js)
    try {
      const base64 = await fileToBase64(file)
      const res = await parseDocumentApi(file.name, base64, token)
      if (res.text && res.text.length > 10) {
        return cleanText(res.text)
      }
    } catch (err) {
      console.warn('Server-side PDF extraction error:', err)
    }

    throw new Error(
      `Could not extract text from "${file.name}". The PDF might be a scanned image or password-protected. Please copy and paste the text directly.`
    )
  }

  // Fallback for unknown extensions: try server
  try {
    const base64 = await fileToBase64(file)
    const res = await parseDocumentApi(file.name, base64, token)
    if (res.text && res.text.length > 10) {
      return cleanText(res.text)
    }
  } catch {
    // Ignore fallback failure
  }

  throw new Error(`Unsupported document format for "${file.name}". Please upload a PDF, DOCX, or TXT file.`)
}
