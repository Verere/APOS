import { NextResponse } from 'next/server'
import { sendEmail } from '@/utils/email'

const isValidEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)

export async function POST(request) {
  let body
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Please submit a valid request.' }, { status: 400 })
  }

  const name = typeof body?.name === 'string' ? body.name.trim() : ''
  const email = typeof body?.email === 'string' ? body.email.trim() : ''
  const phone = typeof body?.phone === 'string' ? body.phone.trim() : ''
  const contactRequest = typeof body?.request === 'string' ? body.request.trim() : ''

  if (
    !name || name.length > 100 ||
    !email || email.length > 254 || !isValidEmail(email) ||
    !phone || phone.length > 40 ||
    !contactRequest || contactRequest.length > 5000
  ) {
    return NextResponse.json({ error: 'Please provide a valid name, email, phone, and request.' }, { status: 400 })
  }

  const result = await sendEmail({
    to: 'info@marketbook.app',
    replyTo: email,
    subject: 'New website contact request',
    text: `Name: ${name}\nEmail: ${email}\nPhone: ${phone}\n\nRequest:\n${contactRequest}`,
  })

  if (!result.ok) {
    console.error('Contact form email failed:', result.error)
    return NextResponse.json({ error: 'Unable to send your message right now. Please try again later.' }, { status: 503 })
  }

  return NextResponse.json({ message: 'Your message has been sent.' })
}
