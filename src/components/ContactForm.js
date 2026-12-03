'use client'

import { useState } from 'react'

const fieldClassName = 'w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-gray-600 dark:bg-gray-800 dark:text-white'

export default function ContactForm() {
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [feedback, setFeedback] = useState({ type: '', message: '' })

  const handleSubmit = async (event) => {
    event.preventDefault()
    setIsSubmitting(true)
    setFeedback({ type: '', message: '' })

    const form = event.currentTarget
    const formData = new FormData(form)

    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: formData.get('name'),
          email: formData.get('email'),
          phone: formData.get('phone'),
          request: formData.get('request'),
        }),
      })
      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.error || 'Unable to send your message. Please try again.')
      }

      form.reset()
      setFeedback({ type: 'success', message: 'Your message has been sent. We’ll be in touch soon.' })
    } catch (error) {
      setFeedback({ type: 'error', message: error.message || 'Unable to send your message. Please try again.' })
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="rounded-2xl border border-gray-200 bg-gray-50 p-6 shadow-sm dark:border-gray-700 dark:bg-gray-800 sm:p-8">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        <div>
          <label htmlFor="contact-name" className="mb-2 block text-sm font-semibold text-gray-800 dark:text-gray-200">Name</label>
          <input id="contact-name" name="name" type="text" autoComplete="name" maxLength={100} required className={fieldClassName} />
        </div>
        <div>
          <label htmlFor="contact-email" className="mb-2 block text-sm font-semibold text-gray-800 dark:text-gray-200">Email</label>
          <input id="contact-email" name="email" type="email" autoComplete="email" maxLength={254} required className={fieldClassName} />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="contact-phone" className="mb-2 block text-sm font-semibold text-gray-800 dark:text-gray-200">Phone</label>
          <input id="contact-phone" name="phone" type="tel" autoComplete="tel" maxLength={40} required className={fieldClassName} />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="contact-request" className="mb-2 block text-sm font-semibold text-gray-800 dark:text-gray-200">Request</label>
          <textarea id="contact-request" name="request" rows={5} maxLength={5000} required className={fieldClassName} placeholder="Tell us how we can help." />
        </div>
      </div>

      {feedback.message && (
        <p role={feedback.type === 'error' ? 'alert' : 'status'} className={`mt-4 text-sm ${feedback.type === 'error' ? 'text-red-600 dark:text-red-400' : 'text-green-700 dark:text-green-400'}`}>
          {feedback.message}
        </p>
      )}

      <button type="submit" disabled={isSubmitting} className="mt-6 inline-flex w-full items-center justify-center rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-6 py-3 font-semibold text-white shadow-md transition hover:from-blue-700 hover:to-indigo-700 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto">
        {isSubmitting ? 'Sending...' : 'Send request'}
      </button>
    </form>
  )
}
