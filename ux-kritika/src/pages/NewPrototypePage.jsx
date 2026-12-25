import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import uploadIcon from '../assets/upload.svg'
import { useAuth } from '../context/useAuth.js'
import { supabase } from '../lib/supabase.js'

const MAX_IMAGE_SIZE = 5 * 1024 * 1024
const IMAGE_EXTENSIONS = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
}

function validateFigmaUrl(value) {
  if (!value) {
    return ''
  }

  try {
    const url = new URL(value)
    const isFigmaHost = url.hostname === 'figma.com' || url.hostname === 'www.figma.com'

    return url.protocol === 'https:' && isFigmaHost && !url.port
      ? ''
      : 'Unesite HTTPS adresu sa domena figma.com.'
  } catch {
    return 'Unesite ispravnu HTTPS adresu sa domena figma.com.'
  }
}

function validateForm(form, image) {
  const errors = {}
  const titleLength = [...form.title.trim()].length
  const descriptionLength = [...form.description].length

  if (titleLength < 3 || titleLength > 80) {
    errors.title = 'Naslov mora imati od 3 do 80 znakova.'
  }

  if (descriptionLength > 500) {
    errors.description = 'Opis može imati najviše 500 znakova.'
  }

  const figmaUrlError = validateFigmaUrl(form.figmaUrl.trim())
  if (figmaUrlError) {
    errors.figmaUrl = figmaUrlError
  }

  if (!image) {
    errors.image = 'Izaberite sliku u PNG, JPEG ili WebP formatu do 5 MB.'
  }

  return errors
}

function NewPrototypePage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ title: '', description: '', figmaUrl: '' })
  const [image, setImage] = useState(null)
  const [fieldErrors, setFieldErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [previewUrl, setPreviewUrl] = useState('')

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl)
      }
    }
  }, [previewUrl])

  function updateField(event) {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
    setFieldErrors((current) => ({ ...current, [name]: '' }))
    setFormError('')
  }

  function selectImage(file) {
    if (!file) {
      return
    }

    if (!Object.hasOwn(IMAGE_EXTENSIONS, file.type)) {
      setFieldErrors((current) => ({
        ...current,
        image: 'Izaberite PNG, JPEG ili WebP sliku.',
      }))
      return
    }

    if (file.size > MAX_IMAGE_SIZE) {
      setFieldErrors((current) => ({
        ...current,
        image: 'Slika je veća od 5 MB. Izaberite manju datoteku.',
      }))
      return
    }

    setPreviewUrl(URL.createObjectURL(file))
    setImage(file)
    setFieldErrors((current) => ({ ...current, image: '' }))
    setFormError('')
  }

  function handleImageChange(event) {
    selectImage(event.target.files?.[0])
    event.target.value = ''
  }

  function handleImageDrop(event) {
    event.preventDefault()
    selectImage(event.dataTransfer.files?.[0])
  }

  async function removeUploadedImage(path) {
    try {
      const { error } = await supabase.storage.from('prototypes').remove([path])
      if (error) {
        console.error('Brisanje neuspešno sačuvane slike nije uspelo.', error)
        return false
      }
      return true
    } catch (error) {
      console.error('Brisanje neuspešno sačuvane slike nije uspelo.', error)
      return false
    }
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setFormError('')
    const errors = validateForm(form, image)
    setFieldErrors(errors)

    if (Object.keys(errors).length > 0) {
      return
    }

    if (!user) {
      setFormError('Prijavite se ponovo da biste objavili prototip.')
      return
    }

    setIsSubmitting(true)
    let uploadedImagePath = ''
    let prototypeSaved = false

    try {
      const extension = IMAGE_EXTENSIONS[image.type]
      uploadedImagePath = `${user.id}/${crypto.randomUUID()}.${extension}`

      const { error: uploadError } = await supabase.storage
        .from('prototypes')
        .upload(uploadedImagePath, image, { contentType: image.type, upsert: false })

      if (uploadError) {
        console.error('Slanje slike prototipa nije uspelo.', uploadError)
        setFormError('Slika nije mogla da se pošalje. Proverite vezu i pokušajte ponovo.')
        return
      }

      const { data, error: insertError } = await supabase
        .from('prototypes')
        .insert({
          title: form.title.trim(),
          description: form.description.trim() || null,
          figma_url: form.figmaUrl.trim() || null,
          image_path: uploadedImagePath,
        })
        .select('id')
        .single()

      if (insertError) {
        console.error('Čuvanje prototipa nije uspelo.', insertError)
        const imageRemoved = await removeUploadedImage(uploadedImagePath)
        setFormError(imageRemoved
          ? 'Prototip nije sačuvan. Proverite podatke i pokušajte ponovo.'
          : 'Prototip nije sačuvan, a slika nije mogla da se ukloni. Pokušajte ponovo ili se obratite podršci.')
        return
      }

      prototypeSaved = true
      navigate(`/prototip/${data.id}`)
    } catch (error) {
      console.error('Objava prototipa nije uspela.', error)
      const imageRemoved = uploadedImagePath && !prototypeSaved
        ? await removeUploadedImage(uploadedImagePath)
        : true
      setFormError(imageRemoved
        ? 'Prototip nije mogao da se objavi. Pokušajte ponovo.'
        : 'Prototip nije sačuvan, a slika nije mogla da se ukloni. Pokušajte ponovo ili se obratite podršci.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="new-prototype-page">
      <section className="new-prototype-content" aria-labelledby="new-prototype-title">
        <h1 id="new-prototype-title">Objavi prototip</h1>
        <form className="new-prototype-card" onSubmit={handleSubmit} noValidate>
          <div className="new-prototype-fields">
            <div className="form-field">
              <label htmlFor="prototype-title">Naslov</label>
              <input
                id="prototype-title"
                name="title"
                type="text"
                value={form.title}
                onChange={updateField}
                minLength={3}
                maxLength={80}
                required
                aria-invalid={Boolean(fieldErrors.title)}
                aria-describedby={fieldErrors.title ? 'prototype-title-error' : undefined}
              />
              {fieldErrors.title && (
                <p className="field-error" id="prototype-title-error">{fieldErrors.title}</p>
              )}
            </div>

            <div className="form-field">
              <label htmlFor="prototype-description">Opis (opciono)</label>
              <textarea
                id="prototype-description"
                name="description"
                value={form.description}
                onChange={updateField}
                maxLength={500}
                aria-invalid={Boolean(fieldErrors.description)}
                aria-describedby={fieldErrors.description ? 'prototype-description-error' : undefined}
              />
              {fieldErrors.description && (
                <p className="field-error" id="prototype-description-error">{fieldErrors.description}</p>
              )}
              <span className="field-hint">{[...form.description].length}/500 znakova</span>
            </div>

            <div className="form-field">
              <label htmlFor="prototype-figma-url">Link ka Figmi (opciono)</label>
              <input
                id="prototype-figma-url"
                name="figmaUrl"
                type="url"
                value={form.figmaUrl}
                onChange={updateField}
                placeholder="https://www.figma.com/…"
                aria-invalid={Boolean(fieldErrors.figmaUrl)}
                aria-describedby={fieldErrors.figmaUrl ? 'prototype-figma-url-error' : undefined}
              />
              {fieldErrors.figmaUrl && (
                <p className="field-error" id="prototype-figma-url-error">{fieldErrors.figmaUrl}</p>
              )}
            </div>
          </div>

          <div className="form-field">
            <label className="form-field-label" htmlFor="prototype-image">
              Slika prototipa
            </label>
            <div
              className={`prototype-dropzone${fieldErrors.image ? ' has-error' : ''}`}
              onDragOver={(event) => event.preventDefault()}
              onDrop={handleImageDrop}
            >
              {previewUrl ? (
                <img className="prototype-image-preview" src={previewUrl} alt="Pregled izabrane slike prototipa" />
              ) : (
                <>
                  <span className="prototype-upload-icon" aria-hidden="true">
                    <img src={uploadIcon} alt="" />
                  </span>
                  <span className="prototype-dropzone-copy">
                    Prevuci sliku ovde ili <span>izaberi datoteku</span>
                  </span>
                  <span className="prototype-upload-hint" id="prototype-image-hint">
                    PNG, JPEG ili WebP do 5 MB
                  </span>
                </>
              )}
              <input
                id="prototype-image"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleImageChange}
                aria-invalid={Boolean(fieldErrors.image)}
                aria-describedby={fieldErrors.image ? 'prototype-image-error' : 'prototype-image-hint'}
                required
              />
            </div>
            {previewUrl && (
              <span className="field-hint" id="prototype-image-hint">
                Izabrana datoteka: {image.name} · PNG, JPEG ili WebP do 5 MB
              </span>
            )}
            {fieldErrors.image && (
              <p className="field-error" id="prototype-image-error">{fieldErrors.image}</p>
            )}
          </div>

          {formError && <p className="form-error" role="alert">{formError}</p>}

          <div className="new-prototype-actions">
            <button className="primary-button" type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Objavljivanje...' : 'Objavi'}
            </button>
            <Link className="secondary-button" to="/">Otkaži</Link>
          </div>
        </form>
      </section>
    </main>
  )
}

export default NewPrototypePage
