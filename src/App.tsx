import './App.css'
import * as React from "react";
import {useState} from "react";

type FieldName = 'name' | 'email' | 'phone' | 'message';
type FieldErrors = Partial<Record<FieldName, string>>;
type ApiErrorResponse = {
    ok?: boolean
    error?: string
    fieldErrors?: FieldErrors
}

const REQUEST_TIMEOUT_MS = 25_000

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function App() {
    const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle')
    const [errorText, setErrorText] = useState('')
    const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})

    const clearFieldError = (field: FieldName) => {
        if (!fieldErrors[field]) return
        setFieldErrors((prev) => ({ ...prev, [field]: undefined }))
    }

    const submitHandler = async (e: React.SubmitEvent<HTMLFormElement>) => {
        e.preventDefault()

        const form = e.currentTarget
        const formData = new FormData(form)

        const payload = {
            name: String(formData.get('name') ?? '').trim(),
            email: String(formData.get('email') ?? '').trim(),
            phone: String(formData.get('phone') ?? '').trim(),
            message: String(formData.get('message') ?? '').trim(),
        }

        const localErrors: FieldErrors = {}

        if (payload.name.length < 2) {
            localErrors.name = 'Enter your name (min 2 characters)'
        }
        if (!EMAIL_REGEX.test(payload.email)) {
            localErrors.email = 'Enter a valid email'
        }
        if (payload.phone && payload.phone.length < 7) {
            localErrors.phone = 'The phone number is too short';
        }
        if (payload.message.length < 5) {
            localErrors.message = 'Enter a message (min 5 characters)'
        } else if (payload.message.length > 200) {
            localErrors.message = 'The message must not exceed 200 characters'
        }

        if (Object.keys(localErrors).length > 0) {
            setStatus('error')
            setFieldErrors(localErrors)
            setErrorText('Check that the fields have been filled in correctly')
            return
        }

        setStatus('sending')
        setErrorText('')
        setFieldErrors({})

        const controller = new AbortController()
        const timeoutId = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)

        try {
            const response = await fetch('https://feedback-form-backend1.vercel.app/sendMessage', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
                signal: controller.signal,
            })

            const data: ApiErrorResponse | null = await response.json().catch(() => null)

            if (!response.ok) {
                setStatus('error')
                setFieldErrors(data?.fieldErrors ?? {})
                setErrorText(data?.error ?? `Server error (${response.status})`)
                return
            }

            setStatus('sent')
            form.reset()

        } catch (err) {
            setStatus('error')

            if (err instanceof DOMException && err.name === 'AbortError') {
                setErrorText('The server response timed out')
                return
            }
            setErrorText('Server unavailable. Check your connection and try again')
        } finally {
            window.clearTimeout(timeoutId)
        }
    }

  return (
    <form className='form' onSubmit={submitHandler} noValidate>
        <input
            placeholder='Enter your'
            type='text'
            name='name'
            onChange={() => clearFieldError('name')}
        />
        {fieldErrors.name && <p className='errorText'>{fieldErrors.name}</p>}

        <input
            placeholder="Enter your email"
            type='text'
            name='email'
            onChange={() => clearFieldError('email')}
        />
        {fieldErrors.email && <p className='errorText'>{fieldErrors.email}</p>}

        <input
            placeholder="Enter your phone"
            type='text'
            name='phone'
            onChange={() => clearFieldError('phone')}
        />
        {fieldErrors.phone && <p className='errorText'>{fieldErrors.phone}</p>}

        <textarea
            placeholder='Enter message'
            name='message'
            onChange={() => clearFieldError('message')}
        />
        {fieldErrors.message && <p className='errorText'>{fieldErrors.message}</p>}

        <button type='submit' disabled={status === 'sending'}>
            {status === 'sending' ? 'Sending...' : 'Send'}
        </button>
        {status === 'sent' && <p>Message sent</p>}
        {status === 'error' && <p className='errorText'>{errorText}</p>}
    </form>
  )
}

export default App
