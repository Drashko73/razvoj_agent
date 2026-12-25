import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import addIcon from '../assets/add.svg'
import { supabase } from '../lib/supabase.js'

function formatCritiqueCount(count) {
  const remainder100 = count % 100
  const remainder10 = count % 10

  if (remainder10 === 1 && remainder100 !== 11) {
    return `${count} primedba`
  }

  if (remainder10 >= 2 && remainder10 <= 4 && (remainder100 < 12 || remainder100 > 14)) {
    return `${count} primedbe`
  }

  return `${count} primedbi`
}

function getAuthor(profile) {
  const author = Array.isArray(profile) ? profile[0] : profile
  return author?.username || 'Autor prototipa'
}

function PrototypeCard({ prototype }) {
  const imageUrl = prototype.image_path
    ? supabase.storage.from('prototypes').getPublicUrl(prototype.image_path).data.publicUrl
    : ''
  const critiqueCount = prototype.critiques?.[0]?.count ?? 0

  return (
    <Link
      className="prototype-card"
      to={`/prototip/${prototype.id}`}
      aria-label={`${prototype.title}, autor ${getAuthor(prototype.profiles)}, ${formatCritiqueCount(critiqueCount)}`}
    >
      {imageUrl ? (
        <img className="prototype-card-image" src={imageUrl} alt={`Slika prototipa: ${prototype.title}`} />
      ) : (
        <div className="prototype-card-image prototype-card-image-empty" aria-hidden="true" />
      )}
      <div className="prototype-card-details">
        <h2>{prototype.title}</h2>
        <div className="prototype-card-meta">
          <span>{getAuthor(prototype.profiles)}</span>
          <span>{formatCritiqueCount(critiqueCount)}</span>
        </div>
      </div>
    </Link>
  )
}

function PrototypeListPage() {
  const [prototypes, setPrototypes] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [hasError, setHasError] = useState(false)

  const loadPrototypes = useCallback(async (isCurrent = () => true) => {
    if (!isCurrent()) {
      return
    }

    setIsLoading(true)
    setHasError(false)

    try {
      const { data, error } = await supabase
        .from('prototypes')
        .select('id,title,image_path,created_at,profiles!prototypes_author_id_fkey(username),critiques(count)')
        .order('created_at', { ascending: false })

      if (error) {
        throw error
      }

      if (!isCurrent()) {
        return
      }

      setPrototypes(data ?? [])
    } catch (error) {
      if (!isCurrent()) {
        return
      }

      console.error('Učitavanje prototipova nije uspelo.', error)
      setHasError(true)
    } finally {
      if (isCurrent()) {
        setIsLoading(false)
      }
    }
  }, [])

  useEffect(() => {
    let isCurrent = true
    Promise.resolve().then(() => loadPrototypes(() => isCurrent))

    return () => {
      isCurrent = false
    }
  }, [loadPrototypes])

  return (
    <main className="prototype-list-page">
      <div className="prototype-list-heading">
        <h1>Prototipovi</h1>
        <Link className="primary-button publish-prototype-button" to="/novi">
          <img src={addIcon} alt="" />
          Objavi prototip
        </Link>
      </div>

      {isLoading ? (
        <p className="prototype-list-status" role="status" aria-live="polite">
          Učitavanje prototipova...
        </p>
      ) : hasError ? (
        <section className="prototype-empty-state" aria-labelledby="prototype-load-error">
          <h2 id="prototype-load-error">Prototipovi nisu učitani</h2>
          <p>Došlo je do problema pri učitavanju. Pokušajte ponovo.</p>
          <button className="secondary-button" type="button" onClick={() => loadPrototypes()}>
            Pokušaj ponovo
          </button>
        </section>
      ) : prototypes.length === 0 ? (
        <section className="prototype-empty-state" aria-labelledby="prototype-empty-title">
          <h2 id="prototype-empty-title">Još nema prototipova</h2>
          <p>Objavite prvi prototip i pozovite kolege da podele svoje utiske.</p>
          <Link className="primary-button" to="/novi">Objavi prvi prototip</Link>
        </section>
      ) : (
        <section className="prototype-grid" aria-label="Lista prototipova">
          {prototypes.map((prototype) => (
            <PrototypeCard key={prototype.id} prototype={prototype} />
          ))}
        </section>
      )}
    </main>
  )
}

export default PrototypeListPage
