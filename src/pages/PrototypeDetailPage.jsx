import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import arrowLeftIcon from '../assets/detail-back.svg'
import externalLinkIcon from '../assets/external-link.svg'
import { useAuth } from '../context/useAuth.js'
import { supabase } from '../lib/supabase.js'

const HEURISTICS = [
  'Vidljivost statusa sistema',
  'Usklađenost sistema sa stvarnim svetom',
  'Kontrola i sloboda korisnika',
  'Doslednost i standardi',
  'Sprečavanje grešaka',
  'Prepoznavanje umesto prisećanja',
  'Fleksibilnost i efikasnost upotrebe',
  'Estetski i minimalistički dizajn',
  'Pomoć korisniku da prepozna, razume i ispravi grešku',
  'Pomoć i dokumentacija',
]

const SEVERITIES = [
  { value: 0, label: 'Nije problem' },
  { value: 1, label: 'Kozmetički' },
  { value: 2, label: 'Manji' },
  { value: 3, label: 'Veći' },
  { value: 4, label: 'Katastrofa' },
]

const EMPTY_FORM = { heuristic: '', severity: '', comment: '' }

function getAuthor(profile) {
  const author = Array.isArray(profile) ? profile[0] : profile
  return author?.username || 'Nepoznat autor'
}

function getCritiqueDescription(critique) {
  const heuristic = HEURISTICS[critique.heuristic - 1] || `Heuristika ${critique.heuristic}`
  const comment = critique.comment.length > 80
    ? `${critique.comment.slice(0, 80)}…`
    : critique.comment

  return `${heuristic}: ${comment}`
}

function formatDate(value) {
  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return 'Nepoznat datum'
  }

  return new Intl.DateTimeFormat('sr-Latn-RS', { dateStyle: 'long' }).format(date)
}

function formatCritiqueCount(count) {
  const lastTwoDigits = count % 100
  const lastDigit = count % 10

  if (lastDigit === 1 && lastTwoDigits !== 11) {
    return `${count} primedba`
  }

  if (lastDigit >= 2 && lastDigit <= 4 && (lastTwoDigits < 12 || lastTwoDigits > 14)) {
    return `${count} primedbe`
  }

  return `${count} primedbi`
}

function PrototypeDetailPage() {
  const { id } = useParams()
  const { isLoading: isAuthLoading, user } = useAuth()
  const navigate = useNavigate()
  const [prototype, setPrototype] = useState(null)
  const [critiques, setCritiques] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [notFound, setNotFound] = useState(false)
  const [form, setForm] = useState(EMPTY_FORM)
  const [fieldErrors, setFieldErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [actionError, setActionError] = useState('')
  const [announcement, setAnnouncement] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [deletingCritiqueId, setDeletingCritiqueId] = useState('')
  const [isDeletingPrototype, setIsDeletingPrototype] = useState(false)
  const [pendingImagePath, setPendingImagePath] = useState('')
  const [cleanupError, setCleanupError] = useState('')
  const [isCleaningImage, setIsCleaningImage] = useState(false)

  const loadPrototype = useCallback(async (isCurrent = () => true) => {
    if (!isCurrent()) {
      return
    }

    setIsLoading(true)
    setLoadError('')
    setNotFound(false)

    try {
      const { data: prototypeData, error: prototypeError } = await supabase
        .from('prototypes')
        .select('id,title,description,figma_url,image_path,author_id,created_at,profiles!prototypes_author_id_fkey(username)')
        .eq('id', id)
        .maybeSingle()

      if (prototypeError) {
        throw prototypeError
      }

      if (!isCurrent()) {
        return
      }

      if (!prototypeData) {
        setPrototype(null)
        setCritiques([])
        setNotFound(true)
        return
      }

      const { data: critiqueData, error: critiqueError } = await supabase
        .from('critiques')
        .select('id,prototype_id,author_id,heuristic,severity,comment,created_at,profiles!critiques_author_id_fkey(username)')
        .eq('prototype_id', id)
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })

      if (critiqueError) {
        throw critiqueError
      }

      if (isCurrent()) {
        setPrototype(prototypeData)
        setCritiques(critiqueData ?? [])
      }
    } catch (error) {
      if (!isCurrent()) {
        return
      }

      console.error('Učitavanje detalja prototipa nije uspelo.', error)
      setPrototype(null)
      setCritiques([])
      setLoadError('Detalji prototipa nisu učitani. Proverite vezu i pokušajte ponovo.')
    } finally {
      if (isCurrent()) {
        setIsLoading(false)
      }
    }
  }, [id])

  useEffect(() => {
    let isCurrent = true
    Promise.resolve().then(() => loadPrototype(() => isCurrent))

    return () => {
      isCurrent = false
    }
  }, [loadPrototype])

  function updateField(event) {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
    setFieldErrors((current) => ({ ...current, [name]: '' }))
    setFormError('')
  }

  function validateForm() {
    const errors = {}
    const commentLength = [...form.comment].length
    const trimmedCommentLength = [...form.comment.trim()].length

    if (!form.heuristic) {
      errors.heuristic = 'Izaberite jednu Nilsenovu heuristiku.'
    }

    if (form.severity === '') {
      errors.severity = 'Izaberite nivo ozbiljnosti.'
    }

    if (trimmedCommentLength < 5 || commentLength > 1000) {
      errors.comment = 'Komentar mora imati od 5 do 1000 znakova.'
    }

    return errors
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setFormError('')
    setAnnouncement('')
    const errors = validateForm()
    setFieldErrors(errors)

    if (Object.keys(errors).length > 0) {
      return
    }

    if (!user) {
      setFormError('Prijavite se da biste dodali primedbu.')
      return
    }

    setIsSubmitting(true)

    try {
      const { data, error } = await supabase
        .from('critiques')
        .insert({
          prototype_id: id,
          heuristic: Number(form.heuristic),
          severity: Number(form.severity),
          comment: form.comment.trim(),
        })
        .select('id,prototype_id,author_id,heuristic,severity,comment,created_at,profiles!critiques_author_id_fkey(username)')
        .single()

      if (error) {
        throw error
      }

      setCritiques((current) => [data, ...current])
      setForm(EMPTY_FORM)
      setFieldErrors({})
      setAnnouncement('Primedba je uspešno dodata.')
    } catch (error) {
      console.error('Dodavanje primedbe nije uspelo.', error)
      setFormError('Primedba nije mogla da se doda. Proverite vezu i pokušajte ponovo.')
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleDeleteCritique(critique) {
    if (!window.confirm(
      `Obrisati primedbu „${getCritiqueDescription(critique)}“? Ova radnja se ne može opozvati.`,
    )) {
      return
    }

    setActionError('')
    setDeletingCritiqueId(critique.id)

    try {
      const { data, error } = await supabase
        .from('critiques')
        .delete()
        .eq('id', critique.id)
        .select('id')
        .maybeSingle()

      if (error) {
        throw error
      }

      if (!data) {
        throw new Error('Primedba nije pronađena ili ne može da se obriše.')
      }

      setCritiques((current) => current.filter((item) => item.id !== critique.id))
    } catch (error) {
      console.error('Brisanje primedbe nije uspelo.', error)
      setActionError('Primedba nije mogla da se obriše. Pokušajte ponovo.')
    } finally {
      setDeletingCritiqueId('')
    }
  }

  async function removePrototypeImage(path) {
    const { error } = await supabase.storage.from('prototypes').remove([path])

    if (error) {
      throw error
    }
  }

  async function handleDeletePrototype() {
    if (!prototype || !window.confirm(`Obrisati prototip „${prototype.title}“ i njegovu sliku? Ova radnja se ne može opozvati.`)) {
      return
    }

    setActionError('')
    setIsDeletingPrototype(true)

    try {
      const { data, error } = await supabase
        .from('prototypes')
        .delete()
        .eq('id', prototype.id)
        .select('id')
        .maybeSingle()

      if (error) {
        throw error
      }

      if (!data) {
        throw new Error('Prototip nije pronađen ili ne može da se obriše.')
      }

      if (!prototype.image_path) {
        navigate('/', { replace: true })
        return
      }

      setPendingImagePath(prototype.image_path)

      try {
        await removePrototypeImage(prototype.image_path)
        navigate('/', { replace: true })
      } catch (error) {
        console.error('Prototip je obrisan, ali brisanje slike nije uspelo.', error)
        setCleanupError('Prototip je obrisan, ali slika nije uklonjena. Pokušajte ponovo.')
      }
    } catch (error) {
      console.error('Brisanje prototipa nije uspelo.', error)
      setActionError('Prototip nije mogao da se obriše. Pokušajte ponovo.')
    } finally {
      setIsDeletingPrototype(false)
    }
  }

  async function retryImageCleanup() {
    setCleanupError('')
    setIsCleaningImage(true)

    try {
      await removePrototypeImage(pendingImagePath)
      navigate('/', { replace: true })
    } catch (error) {
      console.error('Ponovno brisanje slike prototipa nije uspelo.', error)
      setCleanupError('Slika i dalje nije uklonjena. Proverite vezu i pokušajte ponovo.')
    } finally {
      setIsCleaningImage(false)
    }
  }

  if (isLoading) {
    return (
      <main className="prototype-detail-page">
        <p className="prototype-detail-status" role="status" aria-live="polite">
          Učitavanje prototipa...
        </p>
      </main>
    )
  }

  if (loadError) {
    return (
      <main className="prototype-detail-page">
        <section className="prototype-detail-state" aria-labelledby="prototype-load-error">
          <h1 id="prototype-load-error">Prototip nije učitan</h1>
          <p>{loadError}</p>
          <button className="secondary-button" type="button" onClick={() => loadPrototype()}>
            Pokušaj ponovo
          </button>
        </section>
      </main>
    )
  }

  if (notFound) {
    return (
      <main className="prototype-detail-page">
        <section className="prototype-detail-state" aria-labelledby="prototype-not-found">
          <h1 id="prototype-not-found">Prototip ne postoji</h1>
          <p>Možda je obrisan ili adresa više nije važeća.</p>
          <Link className="primary-button" to="/">Nazad na prototipove</Link>
        </section>
      </main>
    )
  }

  if (pendingImagePath) {
    return (
      <main className="prototype-detail-page">
        <section className="prototype-detail-state" aria-labelledby="prototype-deleted-title">
          <h1 id="prototype-deleted-title">Prototip je obrisan</h1>
          <p>{cleanupError || 'Uklonite preostalu sliku prototipa iz skladišta.'}</p>
          <button
            className="secondary-button"
            type="button"
            disabled={isCleaningImage}
            onClick={retryImageCleanup}
          >
            {isCleaningImage ? 'Uklanjanje slike...' : 'Pokušaj ponovo'}
          </button>
        </section>
      </main>
    )
  }

  if (!prototype) {
    return null
  }

  const imageUrl = prototype.image_path
    ? supabase.storage.from('prototypes').getPublicUrl(prototype.image_path).data.publicUrl
    : ''
  const commentLength = [...form.comment].length

  return (
    <main className="prototype-detail-page">
      <Link className="prototype-back-link" to="/">
        <img src={arrowLeftIcon} alt="" />
        Nazad na prototipove
      </Link>

      <div className="prototype-detail-grid">
        <section className="prototype-information" aria-labelledby="prototype-title">
          {imageUrl ? (
            <img
              className="prototype-detail-image"
              src={imageUrl}
              alt={`Slika prototipa: ${prototype.title}`}
            />
          ) : (
            <div className="prototype-detail-image prototype-detail-image-empty" aria-hidden="true" />
          )}
          <div className="prototype-information-copy">
            <div className="prototype-title-row">
              <h1 id="prototype-title">{prototype.title}</h1>
              {user?.id === prototype.author_id && (
                <button
                  className="delete-action-button prototype-delete-button"
                  type="button"
                  disabled={isDeletingPrototype}
                  onClick={handleDeletePrototype}
                >
                  {isDeletingPrototype ? 'Brisanje...' : 'Obriši'}
                </button>
              )}
            </div>
            <p className="prototype-detail-meta">
              Autor: {getAuthor(prototype.profiles)} · Datum: {formatDate(prototype.created_at)}
            </p>
            <p className="prototype-description">
              {prototype.description || 'Autor nije dodao opis.'}
            </p>
            {prototype.figma_url && (
              <a
                className="prototype-figma-link"
                href={prototype.figma_url}
                target="_blank"
                rel="noopener noreferrer"
              >
                Otvori u Figmi
                <img src={externalLinkIcon} alt="" />
              </a>
            )}
          </div>
        </section>

        <section className="prototype-feedback" aria-label="Primedbe i obrazac">
          <section className="critique-list-card" aria-labelledby="critiques-title">
            <div className="critique-list-heading">
              <h2 id="critiques-title">Primedbe</h2>
              <span>{formatCritiqueCount(critiques.length)}</span>
            </div>

            {critiques.length === 0 ? (
              <p className="critique-empty-state">
                Još nema primedbi. Budite prvi i podelite predlog za poboljšanje.
              </p>
            ) : (
              <ul className="critique-list">
                {critiques.map((critique) => (
                  <li className="critique-item" key={critique.id}>
                    <div className="critique-item-heading">
                      <h3>{HEURISTICS[critique.heuristic - 1] || `Heuristika ${critique.heuristic}`}</h3>
                      <span className={`severity-badge severity-${critique.severity}`}>
                        {critique.severity} {SEVERITIES[critique.severity]?.label || 'Nepoznata'}
                      </span>
                    </div>
                    <p className="critique-comment">{critique.comment}</p>
                    <div className="critique-item-footer">
                      <p>{getAuthor(critique.profiles)} · {formatDate(critique.created_at)}</p>
                      {user?.id === critique.author_id && (
                        <button
                          className="delete-action-button"
                          type="button"
                          aria-label={`Obriši primedbu: ${getCritiqueDescription(critique)}`}
                          disabled={deletingCritiqueId === critique.id}
                          onClick={() => handleDeleteCritique(critique)}
                        >
                          {deletingCritiqueId === critique.id ? 'Brisanje...' : 'Obriši'}
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {isAuthLoading ? (
            <p className="prototype-detail-status" role="status">Proveravamo prijavu...</p>
          ) : user ? (
            <section className="critique-form-section" aria-labelledby="new-critique-title">
              <h2 id="new-critique-title">Nova primedba</h2>
              <form className="critique-form-card" onSubmit={handleSubmit} noValidate>
                <div className="form-field">
                  <label htmlFor="critique-heuristic">Heuristika</label>
                  <select
                    id="critique-heuristic"
                    name="heuristic"
                    value={form.heuristic}
                    onChange={updateField}
                    required
                    aria-invalid={Boolean(fieldErrors.heuristic)}
                    aria-describedby={fieldErrors.heuristic ? 'critique-heuristic-error' : undefined}
                  >
                    <option value="">Izaberi Nilsenovu heuristiku</option>
                    {HEURISTICS.map((heuristic, index) => (
                      <option key={heuristic} value={index + 1}>
                        {index + 1}. {heuristic}
                      </option>
                    ))}
                  </select>
                  {fieldErrors.heuristic && (
                    <p className="field-error" id="critique-heuristic-error">{fieldErrors.heuristic}</p>
                  )}
                </div>

                <fieldset
                  className="severity-field"
                  aria-describedby={fieldErrors.severity ? 'critique-severity-error' : 'severity-hint'}
                >
                  <legend>Ozbiljnost</legend>
                  <div className="severity-options">
                    {SEVERITIES.map((severity) => (
                      <label className="severity-option" key={severity.value}>
                        <input
                          type="radio"
                          name="severity"
                          value={severity.value}
                          checked={form.severity === String(severity.value)}
                          onChange={updateField}
                          required
                          aria-invalid={Boolean(fieldErrors.severity)}
                        />
                        <span className={`severity-badge severity-${severity.value}`}>
                          {severity.value} {severity.label}
                        </span>
                      </label>
                    ))}
                  </div>
                  {fieldErrors.severity ? (
                    <p className="field-error" id="critique-severity-error">{fieldErrors.severity}</p>
                  ) : (
                    <p className="field-hint" id="severity-hint">
                      0 nije problem, 4 mora da se popravi pre objavljivanja
                    </p>
                  )}
                </fieldset>

                <div className="form-field">
                  <label htmlFor="critique-comment">Komentar</label>
                  <textarea
                    id="critique-comment"
                    name="comment"
                    value={form.comment}
                    onChange={updateField}
                    minLength={5}
                    maxLength={1000}
                    required
                    aria-invalid={Boolean(fieldErrors.comment)}
                    aria-describedby={fieldErrors.comment
                      ? 'critique-comment-error critique-comment-count'
                      : 'critique-comment-count'}
                  />
                  {fieldErrors.comment && (
                    <p className="field-error" id="critique-comment-error">{fieldErrors.comment}</p>
                  )}
                  <span className="field-hint" id="critique-comment-count">
                    {commentLength}/1000 znakova
                  </span>
                </div>

                {formError && <p className="form-error" role="alert">{formError}</p>}
                {actionError && <p className="form-error" role="alert">{actionError}</p>}
                <div className="critique-form-actions">
                  <button className="primary-button" type="submit" disabled={isSubmitting}>
                    {isSubmitting ? 'Dodavanje...' : 'Dodaj primedbu'}
                  </button>
                </div>
              </form>
              <p className="detail-announcement" role="status" aria-live="polite">
                {announcement}
              </p>
            </section>
          ) : (
            <section className="critique-sign-in" aria-labelledby="critique-sign-in-title">
              <h2 id="critique-sign-in-title">Podelite svoje mišljenje</h2>
              <p>Prijavite se da biste dodali primedbu na ovaj prototip.</p>
              <Link className="primary-button" to="/prijava">Prijavi se</Link>
            </section>
          )}
          {actionError && !user && <p className="form-error" role="alert">{actionError}</p>}
        </section>
      </div>
    </main>
  )
}

export default PrototypeDetailPage
