import { useEffect, useMemo, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import {
  ArrowLeft,
  BookOpen,
  Check,
  ChevronRight,
  CircleUserRound,
  Compass,
  Crown,
  LogOut,
  Plus,
  ScrollText,
  Shield,
  Sparkles,
  Trash2,
  UserRound,
  X,
  Package,
  Pencil,
  Save,
} from 'lucide-react'
import { supabase } from './lib/supabase'
import type { User } from '@supabase/supabase-js'

type Campaign = {
  id: string
  name: string
  description: string
  cover_url: string | null
  created_at: string
}
type Character = {
  id: string
  campaign_id: string
  user_id: string
  name: string
  description: string
  hp: number
  max_hp: number
  strength: number
  dexterity: number
  intelligence: number
  defense: number
}
type Item = {
  id: string
  character_id: string
  name: string
  description: string
  quantity: number
}
type Profile = {
  id: string
  role: 'admin' | 'user'
  display_name: string | null
  avatar_url: string | null
}

const emptyCharacter = {
  name: '',
  description: '',
  hp: 20,
  max_hp: 20,
  strength: 10,
  dexterity: 10,
  intelligence: 10,
  defense: 10,
}

export default function App() {
  const [user, setUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [campaigns, setCampaigns] = useState<Campaign[]>([])
  const [characters, setCharacters] = useState<Character[]>([])
  const [items, setItems] = useState<Item[]>([])
  const [selectedCampaign, setSelectedCampaign] = useState<Campaign | null>(null)
  const [selectedCharacter, setSelectedCharacter] = useState<Character | null>(null)
  const [page, setPage] = useState<'campaigns' | 'character' | 'admin'>('campaigns')
  const [loading, setLoading] = useState(true)
  const [notice, setNotice] = useState('')
  const [showCampaignForm, setShowCampaignForm] = useState(false)
  const [editingCampaign, setEditingCampaign] = useState<Campaign | null>(null)
  const [showCharacterForm, setShowCharacterForm] = useState(false)
  const [editingCharacter, setEditingCharacter] = useState<Character | null>(null)
  const [itemForm, setItemForm] = useState(false)
  const [editingItem, setEditingItem] = useState<Item | null>(null)
  const [adminCampaignId, setAdminCampaignId] = useState('')
  const [adminCharacterId, setAdminCharacterId] = useState('')

  const isAdmin = profile?.role === 'admin'
  const myCharacters = useMemo(
    () => characters.filter((c) => c.user_id === user?.id),
    [characters, user],
  )
  const campaignCharacter = (id: string) =>
    characters.find((c) => c.campaign_id === id && c.user_id === user?.id)

  useEffect(() => {
    if (!supabase) {
      setLoading(false)
      return
    }
    supabase.auth.getSession().then(({ data }) => setUser(data.session?.user ?? null))
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) =>
      setUser(session?.user ?? null),
    )
    return () => listener.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!user || !supabase) {
      setProfile(null)
      setCampaigns([])
      setCharacters([])
      setItems([])
      setLoading(false)
      return
    }
    void loadData()
  }, [user])

  async function loadData() {
    if (!supabase || !user) return
    setLoading(true)
    const [p, c, ch, it] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', user.id).maybeSingle(),
      supabase.from('campaigns').select('*').order('created_at', { ascending: false }),
      supabase.from('characters').select('*'),
      supabase.from('inventory_items').select('*'),
    ])
    if (p.error) flash(p.error.message)
    setProfile(p.data)
    setCampaigns(c.data ?? [])
    setCharacters(ch.data ?? [])
    setItems(it.data ?? [])
    setLoading(false)
  }

  function flash(message: string) {
    setNotice(message)
    window.setTimeout(() => setNotice(''), 3500)
  }
  async function signIn() {
    if (!supabase) return flash('Configure les variables Supabase dans le fichier .env.local.')
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    })
    if (error) flash(error.message)
  }
  async function signOut() {
    await supabase?.auth.signOut()
    setSelectedCampaign(null)
    setSelectedCharacter(null)
    setPage('campaigns')
  }

  async function saveCampaign(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!supabase) return
    const f = new FormData(e.currentTarget)
    const payload = {
      name: String(f.get('name')).trim(),
      description: String(f.get('description')).trim(),
      cover_url: String(f.get('cover_url')).trim() || null,
    }
    const result = editingCampaign
      ? await supabase.from('campaigns').update(payload).eq('id', editingCampaign.id)
      : await supabase.from('campaigns').insert(payload)
    if (result.error) return flash(result.error.message)
    setShowCampaignForm(false)
    setEditingCampaign(null)
    await loadData()
    flash('Campagne enregistrée.')
  }
  async function deleteCampaign(id: string) {
    if (!supabase || !confirm('Supprimer cette campagne et tous ses personnages ?')) return
    const { error } = await supabase.from('campaigns').delete().eq('id', id)
    if (error) return flash(error.message)
    await loadData()
    flash('Campagne supprimée.')
  }
  async function saveCharacter(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!supabase || !selectedCampaign || !user) return
    const f = new FormData(e.currentTarget)
    const payload = {
      campaign_id: selectedCampaign.id,
      user_id: editingCharacter?.user_id ?? user.id,
      name: String(f.get('name')).trim(),
      description: String(f.get('description')).trim(),
      hp: Number(f.get('hp')),
      max_hp: Number(f.get('max_hp')),
      strength: Number(f.get('strength')),
      dexterity: Number(f.get('dexterity')),
      intelligence: Number(f.get('intelligence')),
      defense: Number(f.get('defense')),
    }
    const result = editingCharacter
      ? await supabase.from('characters').update(payload).eq('id', editingCharacter.id)
      : await supabase.from('characters').insert(payload)
    if (result.error) return flash(result.error.message)
    setShowCharacterForm(false)
    setEditingCharacter(null)
    await loadData()
    flash('Personnage enregistré.')
  }
  async function saveItem(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!supabase || !selectedCharacter) return
    const f = new FormData(e.currentTarget)
    const payload = {
      character_id: selectedCharacter.id,
      name: String(f.get('name')).trim(),
      description: String(f.get('description')).trim(),
      quantity: Math.max(1, Number(f.get('quantity'))),
    }
    const result = editingItem
      ? await supabase.from('inventory_items').update(payload).eq('id', editingItem.id)
      : await supabase.from('inventory_items').insert(payload)
    if (result.error) return flash(result.error.message)
    setItemForm(false)
    setEditingItem(null)
    await loadData()
  }
  async function deleteItem(id: string) {
    if (!supabase || !confirm('Retirer cet objet de l’inventaire ?')) return
    const { error } = await supabase.from('inventory_items').delete().eq('id', id)
    if (error) flash(error.message)
    else await loadData()
  }
  async function deleteCharacter(id: string) {
    if (!supabase || !confirm('Supprimer ce personnage ?')) return
    const { error } = await supabase.from('characters').delete().eq('id', id)
    if (error) flash(error.message)
    else {
      setSelectedCharacter(null)
      await loadData()
    }
  }

  if (!supabase)
    return (
      <div className="setup-screen">
        <div className="brand-mark">M</div>
        <p className="eyebrow">AVENTURE • COMPAGNONS • LÉGENDES</p>
        <h1>Mythoria</h1>
        <p className="muted">Le monde de vos aventures prend forme.</p>
        <div className="setup-card">
          <h3>Configuration nécessaire</h3>
          <p>
            Ajoute les identifiants de ton projet Supabase dans <code>.env.local</code>. Tu
            trouveras les étapes dans le fichier README.
          </p>
        </div>
      </div>
    )

  if (!user)
    return (
      <div className="login-screen">
        <div className="login-art">
          <div className="orb orb-one" />
          <div className="orb orb-two" />
          <div className="login-copy">
            <div className="brand-mark">M</div>
            <p className="eyebrow">VOTRE UNIVERS, VOS HISTOIRES</p>
            <h1>
              Chaque légende
              <br />
              <em>commence quelque part.</em>
            </h1>
            <p className="muted">
              Réunissez vos compagnons, créez vos héros et écrivez ensemble votre prochaine
              aventure.
            </p>
            <div className="login-foot">
              <Sparkles size={15} /> Un espace privé pour votre table de jeu
            </div>
          </div>
        </div>
        <div className="login-panel">
          <div className="panel-inner">
            <div className="mini-brand">
              <span className="brand-mark small">M</span>
              <span>MYTHORIA</span>
            </div>
            <div>
              <p className="eyebrow">BIENVENUE, VOYAGEUR</p>
              <h2>
                Entrez dans
                <br />
                votre univers.
              </h2>
              <p className="muted">
                Connectez-vous pour retrouver vos campagnes et vos personnages.
              </p>
              <button className="google-button" onClick={signIn}>
                <GoogleIcon /> Continuer avec Google
              </button>
              <p className="tiny muted center">Accès réservé aux membres de votre groupe.</p>
            </div>
            <div className="panel-bottom">
              MYTHORIA <span>•</span> ÉDITION 01
            </div>
          </div>
        </div>
        {notice && <div className="toast">{notice}</div>}
      </div>
    )

  const openCampaign = (campaign: Campaign) => {
    setSelectedCampaign(campaign)
    setPage('character')
    setSelectedCharacter(campaignCharacter(campaign.id) ?? null)
  }
  const openCharacter = (character: Character) => {
    setSelectedCharacter(character)
    setSelectedCampaign(campaigns.find((c) => c.id === character.campaign_id) ?? null)
  }
  const activeItems = selectedCharacter
    ? items.filter((i) => i.character_id === selectedCharacter.id)
    : []

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <span className="brand-mark small">M</span>
          <span>MYTHORIA</span>
        </div>
        <div className="side-label">ESPACE DE JEU</div>
        <button
          className={`nav-link ${page === 'campaigns' ? 'active' : ''}`}
          onClick={() => {
            setPage('campaigns')
            setSelectedCampaign(null)
            setSelectedCharacter(null)
          }}
        >
          <Compass size={17} /> Campagnes
        </button>
        <button
          className={`nav-link ${page === 'admin' ? 'active' : ''}`}
          onClick={() => (isAdmin ? setPage('admin') : flash('Accès administrateur requis.'))}
        >
          <Shield size={17} /> Administration {isAdmin && <span className="admin-dot" />}
        </button>
        <div className="sidebar-bottom">
          <div className="profile-mini">
            <img
              src={user.user_metadata.avatar_url || ''}
              onError={(e) => (e.currentTarget.style.display = 'none')}
            />
            <div className="profile-fallback">
              <UserRound size={16} />
            </div>
            <div className="profile-text">
              <strong>{user.user_metadata.full_name || user.email}</strong>
              <span>{isAdmin ? 'Administrateur' : 'Aventurier'}</span>
            </div>
          </div>
          <button className="nav-link logout" onClick={signOut}>
            <LogOut size={16} /> Déconnexion
          </button>
        </div>
      </aside>
      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumb">
            MYTHORIA <ChevronRight size={13} />{' '}
            <span>
              {page === 'admin'
                ? 'ADMINISTRATION'
                : page === 'character'
                  ? 'CAMPAGNE'
                  : 'MES CAMPAGNES'}
            </span>
          </div>
          <div className="top-user">
            <span>{user.user_metadata.full_name || user.email}</span>
            <div className="avatar-small">
              {(user.user_metadata.full_name || user.email || 'M').slice(0, 1).toUpperCase()}
            </div>
          </div>
        </header>
        <div className="content">
          {loading ? (
            <div className="loading-state">
              <div className="loader" />
              <p>Préparation de votre univers…</p>
            </div>
          ) : (
            <>
              {page === 'campaigns' && (
                <>
                  <div className="page-heading">
                    <div>
                      <p className="eyebrow">VOTRE TABLE DE JEU</p>
                      <h1>
                        Les campagnes<span className="gold-dot">.</span>
                      </h1>
                      <p className="muted">
                        Retrouvez vos aventures et choisissez votre prochaine destinée.
                      </p>
                    </div>
                    <div className="heading-icon">
                      <BookOpen size={23} />
                    </div>
                  </div>
                  <div className="section-line">
                    <span>VOS CAMPAGNES</span>
                    <span>{campaigns.length.toString().padStart(2, '0')} DISPONIBLE(S)</span>
                  </div>
                  {campaigns.length === 0 ? (
                    <div className="empty-state">
                      <div className="empty-icon">
                        <ScrollText size={27} />
                      </div>
                      <h3>Le livre est encore vierge.</h3>
                      <p>Aucune campagne n’a été créée pour le moment.</p>
                      {isAdmin && (
                        <button
                          className="primary-button"
                          onClick={() => {
                            setEditingCampaign(null)
                            setShowCampaignForm(true)
                          }}
                        >
                          <Plus size={16} /> Créer une campagne
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="campaign-grid">
                      {campaigns.map((c, i) => {
                        const character = campaignCharacter(c.id)
                        return (
                          <article className="campaign-card" key={c.id}>
                            <div
                              className="campaign-cover"
                              style={{
                                backgroundImage: c.cover_url
                                  ? `linear-gradient(180deg, transparent 20%, rgba(12,12,11,.85)), url("${c.cover_url}")`
                                  : undefined,
                              }}
                            >
                              <span className="campaign-index">
                                CHRONIQUE {String(i + 1).padStart(2, '0')}
                              </span>
                              <div className="cover-symbol">
                                <Sparkles size={24} />
                              </div>
                            </div>
                            <div className="campaign-info">
                              <h3>{c.name}</h3>
                              <p>{c.description || 'Aucune description pour cette campagne.'}</p>
                              <div className="campaign-footer">
                                <span className={character ? 'status status-ready' : 'status'}>
                                  {character ? (
                                    <>
                                      <Check size={12} /> Personnage créé
                                    </>
                                  ) : (
                                    <>
                                      <CircleUserRound size={12} /> Personnage à créer
                                    </>
                                  )}
                                </span>
                                <button className="text-button" onClick={() => openCampaign(c)}>
                                  Ouvrir <ChevronRight size={15} />
                                </button>
                              </div>
                            </div>
                          </article>
                        )
                      })}
                    </div>
                  )}
                </>
              )}
              {page === 'character' && selectedCampaign && (
                <>
                  <button
                    className="back-button"
                    onClick={() => {
                      setPage('campaigns')
                      setSelectedCampaign(null)
                      setSelectedCharacter(null)
                    }}
                  >
                    <ArrowLeft size={15} /> Toutes les campagnes
                  </button>
                  <div
                    className="campaign-hero"
                    style={{
                      backgroundImage: selectedCampaign.cover_url
                        ? `linear-gradient(90deg, rgba(15,15,14,.96), rgba(15,15,14,.55)), url("${selectedCampaign.cover_url}")`
                        : undefined,
                    }}
                  >
                    <p className="eyebrow">CAMPAGNE • CHRONIQUE</p>
                    <h1>{selectedCampaign.name}</h1>
                    <p>{selectedCampaign.description}</p>
                  </div>
                  {selectedCharacter ? (
                    <>
                      <div className="character-title">
                        <div>
                          <p className="eyebrow">VOTRE PERSONNAGE</p>
                          <h2>{selectedCharacter.name}</h2>
                        </div>
                        <div className="actions">
                          <button
                            className="secondary-button"
                            onClick={() => {
                              setEditingCharacter(selectedCharacter)
                              setShowCharacterForm(true)
                            }}
                          >
                            <Pencil size={14} /> Modifier
                          </button>
                          <button
                            className="secondary-button danger"
                            onClick={() => deleteCharacter(selectedCharacter.id)}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                      <div className="character-layout">
                        <section className="sheet-card">
                          <div className="card-kicker">
                            <ScrollText size={15} /> FICHE DE PERSONNAGE
                          </div>
                          <p className="character-description">
                            {selectedCharacter.description || 'Aucune histoire renseignée.'}
                          </p>
                          <div className="hp-block">
                            <div className="hp-label">
                              <span>POINTS DE VIE</span>
                              <strong>
                                {selectedCharacter.hp} / {selectedCharacter.max_hp}
                              </strong>
                            </div>
                            <div className="hp-track">
                              <div
                                style={{
                                  width: `${Math.min(100, Math.max(0, (selectedCharacter.hp / Math.max(1, selectedCharacter.max_hp)) * 100))}%`,
                                }}
                              />
                            </div>
                          </div>
                          <div className="stat-grid">
                            {[
                              ['FORCE', selectedCharacter.strength],
                              ['DEXTÉRITÉ', selectedCharacter.dexterity],
                              ['INTELLIGENCE', selectedCharacter.intelligence],
                              ['DÉFENSE', selectedCharacter.defense],
                            ].map(([label, value]) => (
                              <div className="stat-box" key={label}>
                                <span>{label}</span>
                                <strong>{value}</strong>
                              </div>
                            ))}
                          </div>
                        </section>
                        <section className="inventory-card">
                          <div className="inventory-heading">
                            <div className="card-kicker">
                              <Package size={15} /> INVENTAIRE
                            </div>
                            <button
                              className="icon-button"
                              onClick={() => {
                                setEditingItem(null)
                                setItemForm(true)
                              }}
                            >
                              <Plus size={17} />
                            </button>
                          </div>
                          {activeItems.length ? (
                            <div className="item-list">
                              {activeItems.map((item) => (
                                <div className="item-row" key={item.id}>
                                  <div className="item-glyph">
                                    <Package size={16} />
                                  </div>
                                  <div className="item-copy">
                                    <strong>{item.name}</strong>
                                    <span>{item.description || 'Sans description'}</span>
                                  </div>
                                  <span className="item-quantity">×{item.quantity}</span>
                                  <button
                                    className="tiny-action"
                                    onClick={() => {
                                      setEditingItem(item)
                                      setItemForm(true)
                                    }}
                                  >
                                    <Pencil size={13} />
                                  </button>
                                  <button
                                    className="tiny-action"
                                    onClick={() => deleteItem(item.id)}
                                  >
                                    <Trash2 size={13} />
                                  </button>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <div className="inventory-empty">
                              Votre sac est vide pour le moment.
                            </div>
                          )}
                        </section>
                      </div>
                    </>
                  ) : (
                    <div className="create-character">
                      <div className="empty-icon">
                        <UserRound size={26} />
                      </div>
                      <h3>Votre histoire reste à écrire.</h3>
                      <p>Vous n’avez pas encore de personnage dans cette campagne.</p>
                      <button
                        className="primary-button"
                        onClick={() => {
                          setEditingCharacter(null)
                          setShowCharacterForm(true)
                        }}
                      >
                        <Plus size={16} /> Créer mon personnage
                      </button>
                      <p className="tiny muted">Un seul personnage est autorisé par campagne.</p>
                    </div>
                  )}
                </>
              )}
              {page === 'admin' && isAdmin && (
                <>
                  <div className="page-heading">
                    <div>
                      <p className="eyebrow">OUTILS DE GESTION</p>
                      <h1>
                        Administration<span className="gold-dot">.</span>
                      </h1>
                      <p className="muted">Gérez les campagnes, les héros et leurs équipements.</p>
                    </div>
                    <div className="heading-icon">
                      <Crown size={23} />
                    </div>
                  </div>
                  <div className="admin-stats">
                    <div>
                      <span>CAMPAGNES</span>
                      <strong>{campaigns.length}</strong>
                    </div>
                    <div>
                      <span>PERSONNAGES</span>
                      <strong>{characters.length}</strong>
                    </div>
                    <div>
                      <span>OBJETS</span>
                      <strong>{items.length}</strong>
                    </div>
                  </div>
                  <div className="admin-section-head">
                    <div>
                      <h2>Campagnes</h2>
                      <p className="muted">Créer et gérer les aventures.</p>
                    </div>
                    <button
                      className="primary-button"
                      onClick={() => {
                        setEditingCampaign(null)
                        setShowCampaignForm(true)
                      }}
                    >
                      <Plus size={16} /> Nouvelle campagne
                    </button>
                  </div>
                  <div className="admin-table">
                    {campaigns.map((c) => (
                      <div className="admin-row" key={c.id}>
                        <div
                          className="table-thumb"
                          style={{
                            backgroundImage: c.cover_url ? `url("${c.cover_url}")` : undefined,
                          }}
                        >
                          <BookOpen size={16} />
                        </div>
                        <div className="table-main">
                          <strong>{c.name}</strong>
                          <span>
                            {characters.filter((ch) => ch.campaign_id === c.id).length}{' '}
                            personnage(s)
                          </span>
                        </div>
                        <button
                          className="tiny-action"
                          onClick={() => {
                            setEditingCampaign(c)
                            setShowCampaignForm(true)
                          }}
                        >
                          <Pencil size={15} />
                        </button>
                        <button className="tiny-action" onClick={() => deleteCampaign(c.id)}>
                          <Trash2 size={15} />
                        </button>
                      </div>
                    ))}
                  </div>
                  <div className="admin-section-head character-admin-head">
                    <div>
                      <h2>Personnages</h2>
                      <p className="muted">Consulter et modifier les fiches et inventaires.</p>
                    </div>
                  </div>
                  <div className="admin-table">
                    {characters.map((ch) => (
                      <div className="admin-row" key={ch.id}>
                        <div className="table-thumb avatar-thumb">
                          <UserRound size={17} />
                        </div>
                        <div className="table-main">
                          <strong>{ch.name}</strong>
                          <span>
                            {campaigns.find((c) => c.id === ch.campaign_id)?.name ||
                              'Campagne inconnue'}{' '}
                            · {ch.user_id === user.id ? 'Vous' : 'Joueur'}
                          </span>
                        </div>
                        <button
                          className="small-outline"
                          onClick={() => {
                            setSelectedCampaign(
                              campaigns.find((c) => c.id === ch.campaign_id) ?? null,
                            )
                            openCharacter(ch)
                            setPage('character')
                          }}
                        >
                          Voir la fiche <ChevronRight size={13} />
                        </button>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </main>
      {showCampaignForm && (
        <Modal
          title={editingCampaign ? 'Modifier la campagne' : 'Nouvelle campagne'}
          onClose={() => {
            setShowCampaignForm(false)
            setEditingCampaign(null)
          }}
        >
          <form onSubmit={saveCampaign}>
            <Field label="Nom de la campagne">
              <input name="name" required maxLength={80} defaultValue={editingCampaign?.name} />
            </Field>
            <Field label="Description">
              <textarea
                name="description"
                rows={4}
                maxLength={500}
                defaultValue={editingCampaign?.description}
              />
            </Field>
            <Field label="URL de l’image de couverture">
              <input
                name="cover_url"
                type="url"
                placeholder="https://…"
                defaultValue={editingCampaign?.cover_url ?? ''}
              />
            </Field>
            <div className="modal-actions">
              <button
                type="button"
                className="secondary-button"
                onClick={() => setShowCampaignForm(false)}
              >
                Annuler
              </button>
              <button className="primary-button">
                <Save size={15} /> Enregistrer
              </button>
            </div>
          </form>
        </Modal>
      )}
      {showCharacterForm && (
        <Modal
          title={editingCharacter ? 'Modifier le personnage' : 'Créer un personnage'}
          onClose={() => {
            setShowCharacterForm(false)
            setEditingCharacter(null)
          }}
        >
          <form onSubmit={saveCharacter}>
            <Field label="Nom du personnage">
              <input name="name" required maxLength={60} defaultValue={editingCharacter?.name} />
            </Field>
            <Field label="Histoire / description">
              <textarea name="description" rows={3} defaultValue={editingCharacter?.description} />
            </Field>
            <div className="form-grid">
              {(
                [
                  ['hp', 'PV actuels', editingCharacter?.hp ?? 20],
                  ['max_hp', 'PV maximum', editingCharacter?.max_hp ?? 20],
                  ['strength', 'Force', editingCharacter?.strength ?? 10],
                  ['dexterity', 'Dextérité', editingCharacter?.dexterity ?? 10],
                  ['intelligence', 'Intelligence', editingCharacter?.intelligence ?? 10],
                  ['defense', 'Défense', editingCharacter?.defense ?? 10],
                ] as const
              ).map(([name, label, value]) => (
                <Field label={label} key={name}>
                  <input
                    name={name}
                    type="number"
                    min="0"
                    max="9999"
                    required
                    defaultValue={value}
                  />
                </Field>
              ))}
            </div>
            <div className="modal-actions">
              <button
                type="button"
                className="secondary-button"
                onClick={() => setShowCharacterForm(false)}
              >
                Annuler
              </button>
              <button className="primary-button">
                <Save size={15} /> Enregistrer
              </button>
            </div>
          </form>
        </Modal>
      )}
      {itemForm && (
        <Modal
          title={editingItem ? 'Modifier l’objet' : 'Ajouter un objet'}
          onClose={() => {
            setItemForm(false)
            setEditingItem(null)
          }}
        >
          <form onSubmit={saveItem}>
            <Field label="Nom de l’objet">
              <input name="name" required maxLength={80} defaultValue={editingItem?.name} />
            </Field>
            <Field label="Description">
              <textarea name="description" rows={3} defaultValue={editingItem?.description} />
            </Field>
            <Field label="Quantité">
              <input
                name="quantity"
                type="number"
                min="1"
                max="9999"
                required
                defaultValue={editingItem?.quantity ?? 1}
              />
            </Field>
            <div className="modal-actions">
              <button type="button" className="secondary-button" onClick={() => setItemForm(false)}>
                Annuler
              </button>
              <button className="primary-button">
                <Save size={15} /> Enregistrer
              </button>
            </div>
          </form>
        </Modal>
      )}
      {notice && (
        <div className="toast">
          {notice}
          <button onClick={() => setNotice('')}>
            <X size={14} />
          </button>
        </div>
      )}
    </div>
  )
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  )
}
function Modal({
  title,
  children,
  onClose,
}: {
  title: string
  children: ReactNode
  onClose: () => void
}) {
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="modal">
        <div className="modal-head">
          <h2>{title}</h2>
          <button className="icon-button" onClick={onClose}>
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}
function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.75 7.18l7.73 6C44.42 37.97 46.98 31.84 46.98 24.55z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59a14.4 14.4 0 0 1 0-9.18l-7.98-6.19a24 24 0 0 0 0 21.56l7.98-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.91-5.8l-7.73-6c-2.14 1.45-4.89 2.3-8.18 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  )
}
