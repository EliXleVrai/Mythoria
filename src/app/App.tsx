import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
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
  Image as ImageIcon,
  Heading,
  Eye,
  EyeOff,
  Play,
  Users,
  DoorOpen,
  Lock,
  Dices,
  FileText,
} from 'lucide-react'
import type { User } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import { Field, GoogleIcon, Modal } from '../components/ui'
import type {
  Campaign,
  Character,
  CatalogItem,
  Role,
  Item,
  Profile,
  GameRoom,
  GameRoomPlayer,
  GameRoll,
  GameRollCard,
} from '../types'

type LoreBlock = {
  id: string
  type: 'heading' | 'text' | 'image'
  content?: string
  url?: string
  caption?: string
  align?: 'left' | 'center' | 'right'
  width?: 'small' | 'medium' | 'large'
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

function catalogItemFor(item: Item): CatalogItem | null {
  const relation = item.item_catalog
  return Array.isArray(relation) ? (relation[0] ?? null) : (relation ?? null)
}

type LorePage = { id: number; campaign_id: string | null; blocks: LoreBlock[] }
type ImportantDocument = {
  id: string
  campaign_id: string
  title: string
  content: string
  updated_at: string
  updated_by: string | null
}

export default function App() {
  const [user, setUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [campaigns, setCampaigns] = useState<Campaign[]>([])
  const [characters, setCharacters] = useState<Character[]>([])
  const [items, setItems] = useState<Item[]>([])
  const [itemCatalog, setItemCatalog] = useState<CatalogItem[]>([])
  const [roles, setRoles] = useState<Role[]>([])
  const [rooms, setRooms] = useState<GameRoom[]>([])
  const [roomPlayers, setRoomPlayers] = useState<GameRoomPlayer[]>([])
  const [gameRolls, setGameRolls] = useState<GameRoll[]>([])
  const [revealedRollCards, setRevealedRollCards] = useState<GameRollCard[]>([])
  const [rollTargetCharacterId, setRollTargetCharacterId] = useState('')
  const [rollStatKey, setRollStatKey] = useState<GameRoll['stat_key']>('strength')
  const [rollModifier, setRollModifier] = useState(0)
  const [rollType, setRollType] = useState<'8' | '20' | '50'>('20')
  const [cardStarFields] = useState(() =>
    Array.from({ length: 50 }, () =>
      Array.from({ length: 1 + Math.floor(Math.random() * 5) }, () => ({
        left: 10 + Math.random() * 80,
        top: 10 + Math.random() * 80,
        size: 2 + Math.random() * 2,
        delay: Math.random() * 2,
      })),
    ),
  )
  const [rollSubmitting, setRollSubmitting] = useState(false)
  const [selectedRoom, setSelectedRoom] = useState<GameRoom | null>(null)
  const [catalogForm, setCatalogForm] = useState<'item' | 'role' | null>(null)
  const [editingCatalogId, setEditingCatalogId] = useState<number | null>(null)
  const [selectedCampaign, setSelectedCampaign] = useState<Campaign | null>(null)
  const [selectedCharacter, setSelectedCharacter] = useState<Character | null>(null)
  const [page, setPage] = useState<
    'campaigns' | 'character' | 'admin' | 'roles' | 'lore' | 'documents' | 'session'
  >('campaigns')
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
  const [loreBlocks, setLoreBlocks] = useState<LoreBlock[]>([])
  const [lorePages, setLorePages] = useState<LorePage[]>([])
  const [loreCampaignId, setLoreCampaignId] = useState('')
  const [loreEditing, setLoreEditing] = useState(false)
  const [loreSaving, setLoreSaving] = useState(false)
  const [importantDocuments, setImportantDocuments] = useState<ImportantDocument[]>([])
  const [documentEditing, setDocumentEditing] = useState(false)
  const [editingDocument, setEditingDocument] = useState<ImportantDocument | null>(null)
  const [documentCampaignId, setDocumentCampaignId] = useState('')
  const [documentTitle, setDocumentTitle] = useState('')
  const [documentContent, setDocumentContent] = useState('')
  const [documentSaving, setDocumentSaving] = useState(false)

  const isAdmin = profile?.role === 'admin'
  const isGameMaster = isAdmin && selectedRoom?.status === 'running' && page === 'session'
  const isRoomParticipant =
    !!selectedRoom &&
    roomPlayers.some((entry) => entry.room_id === selectedRoom.id && entry.user_id === user?.id)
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
      setItemCatalog([])
      setRoles([])
      setRooms([])
      setRoomPlayers([])
      setGameRolls([])
      setRevealedRollCards([])
      setImportantDocuments([])
      setDocumentEditing(false)
      setEditingDocument(null)
      setSelectedRoom(null)
      setLoading(false)
      return
    }
    void loadData()
  }, [user])

  useEffect(() => {
    const client = supabase
    if (!user || !client) return
    const channel = client.channel('mythoria-live-updates')
    ;[
      'campaigns',
      'characters',
      'inventory_items',
      'item_catalog',
      'role_catalog',
      'profiles',
      'lore_pages',
      'important_documents',
      'game_rooms',
      'game_room_players',
    ].forEach((table) => {
      channel.on('postgres_changes', { event: '*', schema: 'public', table }, () => {
        void loadData(false)
      })
    })
    channel.subscribe((status) => {
      if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        console.warn('Mythoria Realtime indisponible :', status)
      }
    })

    // Canal séparé pour les jets : les autres tables ne saturent pas les abonnements Realtime.
    const rollChannel = client.channel('mythoria-roll-updates')
    rollChannel.on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'game_rolls' },
      async (payload) => {
        if (payload.eventType === 'DELETE') {
          const deleted = payload.old as Partial<GameRoll>
          setGameRolls((current) => current.filter((roll) => roll.id !== deleted.id))
          return
        }
        const eventRoll = payload.new as Partial<GameRoll>
        if (!eventRoll?.id) return
        const { data, error } = await client
          .from('game_rolls')
          .select('*')
          .eq('id', eventRoll.id)
          .maybeSingle()
        if (error || !data) return
        const updated = data as GameRoll
        setGameRolls((current) =>
          [updated, ...current.filter((roll) => roll.id !== updated.id)].slice(0, 30),
        )
      },
    )
    rollChannel.on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'game_roll_cards' },
      async (payload) => {
        const eventCard = (payload.eventType === 'DELETE' ? payload.old : payload.new) as
          Partial<GameRollCard> | undefined
        if (!eventCard?.roll_id || eventCard.card_index == null) return
        if (payload.eventType === 'DELETE') {
          setRevealedRollCards((current) =>
            current.filter(
              (card) =>
                card.roll_id !== eventCard.roll_id || card.card_index !== eventCard.card_index,
            ),
          )
          return
        }
        const { data, error } = await client
          .from('game_roll_cards')
          .select('roll_id,card_index,card_number,revealed_at')
          .eq('roll_id', eventCard.roll_id)
          .eq('card_index', eventCard.card_index)
          .not('revealed_at', 'is', null)
          .maybeSingle()
        if (error || !data) return
        const updated = data as GameRollCard
        setRevealedRollCards((current) => [
          updated,
          ...current.filter(
            (card) => card.roll_id !== updated.roll_id || card.card_index !== updated.card_index,
          ),
        ])
      },
    )
    rollChannel.subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        void client
          .from('game_rolls')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(30)
          .then(({ data }) => {
            if (data) setGameRolls(data as GameRoll[])
          })
        void client
          .from('game_roll_cards')
          .select('roll_id,card_index,card_number,revealed_at')
          .not('revealed_at', 'is', null)
          .then(({ data }) => {
            if (data) setRevealedRollCards(data as GameRollCard[])
          })
      }
      if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        console.warn('Mythoria Realtime des jets indisponible :', status)
      }
    })
    return () => {
      void client.removeChannel(channel)
      void client.removeChannel(rollChannel)
    }
  }, [user])

  // Filet de sécurité : synchronise les jets et les cartes même si le WebSocket Realtime
  // du projet Supabase ne transmet pas les événements à un navigateur.
  useEffect(() => {
    const client = supabase
    const roomId = selectedRoom?.id
    if (!client || !user || page !== 'session' || !roomId) return

    let active = true
    let syncing = false

    const syncRoomRolls = async () => {
      if (syncing) return
      syncing = true
      try {
        const { data: rolls, error: rollsError } = await client
          .from('game_rolls')
          .select('*')
          .eq('room_id', roomId)
          .order('created_at', { ascending: false })
          .limit(30)

        if (rollsError) {
          console.warn('Synchronisation des jets impossible :', rollsError.message)
          return
        }
        if (!active) return

        const roomRolls = (rolls ?? []) as GameRoll[]
        setGameRolls((current) => {
          const otherRoomRolls = current.filter((roll) => roll.room_id !== roomId)
          return [...roomRolls, ...otherRoomRolls].slice(0, 30)
        })

        const rollIds = roomRolls.map((roll) => roll.id)
        if (rollIds.length === 0) return

        const { data: cards, error: cardsError } = await client
          .from('game_roll_cards')
          .select('roll_id,card_index,card_number,revealed_at')
          .in('roll_id', rollIds)
          .not('revealed_at', 'is', null)

        if (cardsError) {
          console.warn('Synchronisation des cartes impossible :', cardsError.message)
          return
        }
        if (!active) return

        const roomRollIdSet = new Set(rollIds)
        setRevealedRollCards((current) => [
          ...current.filter((card) => !roomRollIdSet.has(card.roll_id)),
          ...((cards ?? []) as GameRollCard[]),
        ])
      } catch (error) {
        console.warn('Erreur de synchronisation des jets :', error)
      } finally {
        syncing = false
      }
    }

    void syncRoomRolls()
    const intervalId = window.setInterval(() => {
      void syncRoomRolls()
    }, 1500)

    return () => {
      active = false
      window.clearInterval(intervalId)
    }
  }, [user, page, selectedRoom?.id])

  async function loadData(showLoader = true) {
    if (!supabase || !user) return
    if (showLoader) setLoading(true)
    const [
      p,
      c,
      ch,
      it,
      catalog,
      roleData,
      lore,
      documents,
      roomData,
      roomPlayerData,
      rollData,
      rollCardData,
    ] = await Promise.all([
      supabase
        .from('profiles')
        .select('id,role,display_name,avatar_url')
        .eq('id', user.id)
        .maybeSingle(),
      supabase.from('campaigns').select('*').order('created_at', { ascending: false }),
      supabase.from('characters').select('*'),
      supabase
        .from('inventory_items')
        .select('id,character_id,item_id,quantity,item_catalog(id,name,description)'),
      supabase.from('item_catalog').select('id,name,description').order('name'),
      supabase.from('role_catalog').select('*').order('name'),
      supabase.from('lore_pages').select('id,campaign_id,blocks').order('id'),
      supabase.from('important_documents').select('*').order('created_at', { ascending: false }),
      supabase.from('game_rooms').select('*').order('created_at', { ascending: false }),
      supabase.from('game_room_players').select('*'),
      supabase.from('game_rolls').select('*').order('created_at', { ascending: false }).limit(30),
      supabase
        .from('game_roll_cards')
        .select('roll_id,card_index,card_number,revealed_at')
        .not('revealed_at', 'is', null),
    ])
    const error =
      p.error ||
      c.error ||
      ch.error ||
      it.error ||
      catalog.error ||
      roleData.error ||
      lore.error ||
      documents.error ||
      roomData.error ||
      roomPlayerData.error ||
      rollData.error ||
      rollCardData.error
    if (error) flash(error.message)
    setProfile(p.data)
    setCampaigns(c.data ?? [])
    setCharacters(ch.data ?? [])
    setSelectedCharacter((current) =>
      current ? ((ch.data ?? []).find((character) => character.id === current.id) ?? null) : null,
    )
    setSelectedCampaign((current) =>
      current ? ((c.data ?? []).find((campaign) => campaign.id === current.id) ?? null) : null,
    )
    setItems((it.data ?? []) as Item[])
    setItemCatalog(catalog.data ?? [])
    setRoles(roleData.data ?? [])
    setRooms((roomData.data ?? []) as GameRoom[])
    setRoomPlayers((roomPlayerData.data ?? []) as GameRoomPlayer[])
    setGameRolls((rollData.data ?? []) as GameRoll[])
    setRevealedRollCards((rollCardData.data ?? []) as GameRollCard[])
    setSelectedRoom((current) =>
      current
        ? (((roomData.data ?? []).find((room) => room.id === current.id) as GameRoom) ?? null)
        : null,
    )
    const loadedLorePages = (lore.data ?? []) as LorePage[]
    setLorePages(loadedLorePages)
    setImportantDocuments((documents.data ?? []) as ImportantDocument[])
    setLoreBlocks(
      loadedLorePages.find((entry) => entry.campaign_id === (loreCampaignId || null))?.blocks ?? [],
    )
    if (showLoader) setLoading(false)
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

  function updateLoreBlock(id: string, patch: Partial<LoreBlock>) {
    setLoreBlocks((blocks) =>
      blocks.map((block) => (block.id === id ? { ...block, ...patch } : block)),
    )
  }
  function moveLoreBlock(index: number, direction: -1 | 1) {
    setLoreBlocks((blocks) => {
      const next = [...blocks]
      const target = index + direction
      if (target < 0 || target >= next.length) return blocks
      ;[next[index], next[target]] = [next[target], next[index]]
      return next
    })
  }
  async function uploadLoreImage(blockId: string, file?: File) {
    if (!supabase || !user || !file) return
    if (
      !file.type.startsWith('image/') ||
      !['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type)
    )
      return flash('Format accepté : JPG, PNG, WEBP ou GIF.')
    if (file.size > 5 * 1024 * 1024) return flash('L’image doit faire 5 Mo maximum.')
    const path = `${user.id}/${crypto.randomUUID()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '-').slice(-80)}`
    const upload = await supabase.storage
      .from('lore-images')
      .upload(path, file, { upsert: false, contentType: file.type })
    if (upload.error) return flash(upload.error.message)
    const url = supabase.storage.from('lore-images').getPublicUrl(upload.data.path).data.publicUrl
    updateLoreBlock(blockId, { url })
    flash('Image ajoutée au Lore.')
  }
  async function saveLore() {
    if (!supabase || !isAdmin || !user) return
    setLoreSaving(true)
    const existingPage = lorePages.find((entry) => entry.campaign_id === (loreCampaignId || null))
    const payload = {
      title: loreCampaignId
        ? `Lore — ${campaigns.find((campaign) => campaign.id === loreCampaignId)?.name ?? 'Campagne'}`
        : 'Lore de Mythoria',
      campaign_id: loreCampaignId || null,
      blocks: loreBlocks,
      updated_by: user.id,
    }
    const result = existingPage
      ? await supabase.from('lore_pages').update(payload).eq('id', existingPage.id)
      : await supabase.from('lore_pages').insert(payload)
    setLoreSaving(false)
    if (result.error) return flash(result.error.message)
    setLoreEditing(false)
    await loadData(false)
    flash('Lore enregistré.')
  }
  function startNewImportantDocument(campaignId: string) {
    setDocumentCampaignId(campaignId)
    setEditingDocument(null)
    setDocumentTitle('')
    setDocumentContent('')
    setDocumentEditing(true)
  }

  function startEditImportantDocument(document: ImportantDocument) {
    setDocumentCampaignId(document.campaign_id)
    setEditingDocument(document)
    setDocumentTitle(document.title)
    setDocumentContent(document.content)
    setDocumentEditing(true)
  }

  function cancelImportantDocumentEdit() {
    setDocumentEditing(false)
    setEditingDocument(null)
    setDocumentTitle('')
    setDocumentContent('')
  }

  async function saveImportantDocument(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!supabase || !isAdmin || !user || !documentCampaignId) return
    if (!documentTitle.trim()) return flash('Indique le nom du document.')
    setDocumentSaving(true)
    const payload = {
      campaign_id: documentCampaignId,
      title: documentTitle.trim(),
      content: documentContent,
      updated_by: user.id,
      updated_at: new Date().toISOString(),
    }
    const result = editingDocument
      ? await supabase.from('important_documents').update(payload).eq('id', editingDocument.id)
      : await supabase.from('important_documents').insert(payload)
    setDocumentSaving(false)
    if (result.error) return flash(result.error.message)
    cancelImportantDocumentEdit()
    await loadData(false)
    flash(editingDocument ? 'Document modifié.' : 'Document ajouté.')
  }

  async function deleteImportantDocument(document: ImportantDocument) {
    if (!supabase || !isAdmin) return
    if (!confirm(`Supprimer le document « ${document.title} » ?`)) return
    const { error } = await supabase.from('important_documents').delete().eq('id', document.id)
    if (error) return flash(error.message)
    await loadData(false)
    flash('Document supprimé.')
  }

  async function saveCampaign(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!supabase) return
    const f = new FormData(e.currentTarget)
    const file = f.get('cover_file') as File | null
    const url = String(f.get('cover_url')).trim()
    let coverUrl = url || editingCampaign?.cover_url || null
    if (file?.size) {
      if (
        !file.type.startsWith('image/') ||
        !['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type)
      )
        return flash('Format accepté : JPG, PNG, WEBP ou GIF.')
      if (file.size > 5 * 1024 * 1024) return flash('L’image doit faire 5 Mo maximum.')
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '-').slice(-100)
      const path = `${user?.id ?? 'admin'}/${crypto.randomUUID()}-${safeName}`
      const upload = await supabase.storage
        .from('campaign-covers')
        .upload(path, file, { upsert: false, contentType: file.type })
      if (upload.error) return flash(upload.error.message)
      coverUrl = supabase.storage.from('campaign-covers').getPublicUrl(upload.data.path)
        .data.publicUrl
    }
    const payload = {
      name: String(f.get('name')).trim(),
      description: String(f.get('description')).trim(),
      cover_url: coverUrl,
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
    const adminEditing = isAdmin && page === 'admin'
    if (editingCharacter && !isGameMaster && !adminEditing)
      return flash('La modification est réservée au maître du jeu ou à l’administration.')

    const f = new FormData(e.currentTarget)
    const roleId = editingCharacter ? editingCharacter.role_id : Number(f.get('role_id'))
    const role = roles.find((entry) => entry.id === roleId)
    if (!role) return flash('Choisis une classe valide.')

    const lastName = String(f.get('last_name')).trim()
    const firstName = String(f.get('first_name')).trim()
    const gmEdit = !!editingCharacter && (isGameMaster || adminEditing)
    const maxHp = gmEdit ? Math.max(1, Number(f.get('max_hp'))) : role.max_hp
    const stats = gmEdit
      ? {
          strength: Number(f.get('strength')),
          agility: Number(f.get('agility')),
          dexterity: Number(f.get('dexterity')),
          resistance: Number(f.get('resistance')),
          intelligence: Number(f.get('intelligence')),
          perception: Number(f.get('perception')),
          charisma: Number(f.get('charisma')),
        }
      : {
          strength: role.strength,
          agility: role.agility,
          dexterity: role.dexterity,
          resistance: role.resistance,
          intelligence: role.intelligence,
          perception: role.perception,
          charisma: role.charisma,
        }
    const payload = {
      campaign_id: selectedCampaign.id,
      user_id: editingCharacter?.user_id ?? user.id,
      name: `${lastName} ${firstName}`.trim(),
      last_name: lastName,
      first_name: firstName,
      description: String(f.get('description')).trim(),
      hp: gmEdit ? Math.min(maxHp, Math.max(0, Number(f.get('hp')))) : maxHp,
      max_hp: maxHp,
      level: gmEdit ? Math.max(1, Number(f.get('level'))) : 1,
      experience: gmEdit ? Math.max(0, Number(f.get('experience'))) : 0,
      gold: gmEdit ? Math.max(0, Number(f.get('gold'))) : 0,
      ...stats,
      defense: stats.resistance,
      role_id: role.id,
    }
    const result = editingCharacter
      ? await supabase
          .from('characters')
          .update(payload)
          .eq('id', editingCharacter.id)
          .select()
          .single()
      : await supabase.from('characters').insert(payload).select().single()
    if (result.error) return flash(result.error.message)
    setSelectedCharacter(result.data as Character)
    setShowCharacterForm(false)
    setEditingCharacter(null)
    await loadData(false)
    flash(
      editingCharacter
        ? adminEditing
          ? 'Personnage modifié par l’administration.'
          : 'Personnage modifié par le maître du jeu.'
        : 'Personnage créé.',
    )
  }
  async function saveItem(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const adminEditing = isAdmin && page === 'admin'
    if (!supabase || !selectedCharacter || (!isGameMaster && !adminEditing))
      return flash(
        'La gestion des inventaires est réservée au maître du jeu ou à l’administration.',
      )
    const f = new FormData(e.currentTarget)
    const itemId = Number(f.get('item_id'))
    const quantity = Math.max(1, Number(f.get('quantity')))
    const existing = items.find(
      (item) =>
        item.character_id === selectedCharacter.id &&
        item.item_id === itemId &&
        item.id !== editingItem?.id,
    )
    const result = editingItem
      ? await supabase
          .from('inventory_items')
          .update({ item_id: itemId, quantity })
          .eq('id', editingItem.id)
      : existing
        ? await supabase
            .from('inventory_items')
            .update({ quantity: existing.quantity + quantity })
            .eq('id', existing.id)
        : await supabase
            .from('inventory_items')
            .insert({ character_id: selectedCharacter.id, item_id: itemId, quantity })
    if (result.error) return flash(result.error.message)
    setItemForm(false)
    setEditingItem(null)
    await loadData()
  }
  async function saveCatalog(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!supabase || !isAdmin || !catalogForm) return

    const formData = new FormData(e.currentTarget)
    const name = String(formData.get('name')).trim()
    const description = String(formData.get('description')).trim()

    if (catalogForm === 'item') {
      const payload = { name, description }
      const result =
        editingCatalogId === null
          ? await supabase.from('item_catalog').insert(payload)
          : await supabase.from('item_catalog').update(payload).eq('id', editingCatalogId)
      if (result.error) return flash(result.error.message)
    } else {
      const payload = {
        name,
        description,
        hp: Number(formData.get('max_hp')),
        max_hp: Number(formData.get('max_hp')),
        strength: Number(formData.get('strength')),
        agility: Number(formData.get('agility')),
        dexterity: Number(formData.get('dexterity')),
        resistance: Number(formData.get('resistance')),
        intelligence: Number(formData.get('intelligence')),
        perception: Number(formData.get('perception')),
        charisma: Number(formData.get('charisma')),
        defense: Number(formData.get('resistance')),
      }
      const result =
        editingCatalogId === null
          ? await supabase.from('role_catalog').insert(payload)
          : await supabase.from('role_catalog').update(payload).eq('id', editingCatalogId)
      if (result.error) return flash(result.error.message)
    }

    setCatalogForm(null)
    setEditingCatalogId(null)
    await loadData(false)
    flash('Catalogue mis à jour.')
  }
  async function deleteCatalog(type: 'item' | 'role', id: number) {
    if (!supabase || !isAdmin || !confirm('Supprimer cet élément du catalogue ?')) return
    const { error } = await supabase
      .from(type === 'item' ? 'item_catalog' : 'role_catalog')
      .delete()
      .eq('id', id)
    if (error) return flash(error.message)
    await loadData(false)
  }
  async function deleteItem(id: string) {
    const adminEditing = isAdmin && page === 'admin'
    if (!supabase || (!isGameMaster && !adminEditing))
      return flash('Action réservée au maître du jeu ou à l’administration.')
    if (!confirm('Retirer cet objet de l’inventaire ?')) return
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

  async function createRoom(campaign: Campaign) {
    if (!supabase || !isAdmin || !user) return
    const active = rooms.find(
      (room) => room.campaign_id === campaign.id && room.status !== 'finished',
    )
    if (active) return flash('Une salle est déjà ouverte ou en cours pour cette campagne.')
    const { error } = await supabase.from('game_rooms').insert({
      campaign_id: campaign.id,
      created_by: user.id,
      status: 'open',
    })
    if (error) return flash(error.message)
    setSelectedCampaign(campaign)
    setPage('character')
    await loadData(false)
    flash('Salle créée. Les joueurs peuvent maintenant la rejoindre.')
  }

  async function joinRoom(room: GameRoom) {
    if (!supabase || !user) return
    const character = characters.find(
      (entry) => entry.campaign_id === room.campaign_id && entry.user_id === user.id,
    )
    if (!character) return flash('Crée d’abord ton personnage pour rejoindre cette salle.')
    const { error } = await supabase.from('game_room_players').insert({
      room_id: room.id,
      user_id: user.id,
      character_id: character.id,
    })
    if (error) return flash(error.message)
    setSelectedRoom(room)
    await loadData(false)
    flash('Tu as rejoint la salle. En attente du maître du jeu.')
  }

  async function startRoom(room: GameRoom) {
    if (!supabase || !isAdmin || room.status !== 'open') return
    const { error } = await supabase
      .from('game_rooms')
      .update({ status: 'running', started_at: new Date().toISOString() })
      .eq('id', room.id)
      .eq('status', 'open')
    if (error) return flash(error.message)
    setSelectedRoom({ ...room, status: 'running' })
    await loadData(false)
    setPage('session')
    flash('La session est lancée.')
  }

  async function finishRoom(room: GameRoom) {
    if (!supabase || !isAdmin || room.status !== 'running') return
    if (!confirm('Terminer cette session ? Les joueurs ne pourront plus rejoindre la salle.'))
      return
    const { error } = await supabase
      .from('game_rooms')
      .update({ status: 'finished', finished_at: new Date().toISOString() })
      .eq('id', room.id)
    if (error) return flash(error.message)
    setSelectedRoom({ ...room, status: 'finished' })
    const { data: finishedRooms, error: historyError } = await supabase
      .from('game_rooms')
      .select('id')
      .eq('campaign_id', room.campaign_id)
      .eq('status', 'finished')
      .order('finished_at', { ascending: false, nullsFirst: false })
    if (historyError) {
      console.warn('Nettoyage de l’historique des sessions impossible :', historyError.message)
    } else {
      const oldRoomIds = (finishedRooms ?? []).slice(3).map((entry) => entry.id)
      if (oldRoomIds.length) {
        const { error: deleteHistoryError } = await supabase
          .from('game_rooms')
          .delete()
          .in('id', oldRoomIds)
        if (deleteHistoryError)
          console.warn(
            'Suppression des anciennes sessions impossible :',
            deleteHistoryError.message,
          )
      }
    }
    await loadData(false)
    setPage('character')
    flash('La session est terminée.')
  }

  function enterSession(room: GameRoom) {
    setSelectedRoom(room)
    setSelectedCampaign(campaigns.find((campaign) => campaign.id === room.campaign_id) ?? null)
    setPage('session')
  }

  async function createCardRoll() {
    if (!supabase || !isGameMaster || !selectedRoom) return
    if (rollType !== '8' && !rollTargetCharacterId)
      return flash('Choisis le joueur qui doit lancer les cartes.')
    setRollSubmitting(true)
    const { data, error } = await supabase.rpc('mythoria_create_card_roll', {
      p_room_id: selectedRoom.id,
      p_character_id: rollTargetCharacterId || null,
      p_stat_key: rollStatKey,
      p_modifier: rollType === '8' ? 0 : rollModifier,
      p_roll_type: rollType,
    })
    setRollSubmitting(false)
    if (error) return flash(error.message)
    if (typeof data === 'string') {
      const { data: createdRoll, error: fetchError } = await supabase
        .from('game_rolls')
        .select('*')
        .eq('id', data)
        .single()
      if (fetchError) return flash(fetchError.message)
      if (createdRoll) {
        const roll = createdRoll as GameRoll
        setGameRolls((current) =>
          [roll, ...current.filter((entry) => entry.id !== roll.id)].slice(0, 30),
        )
        setRevealedRollCards((current) => current.filter((card) => card.roll_id !== roll.id))
      }
    }
    flash(
      rollType === '8'
        ? 'Le jet de grande décision est prêt. Le maître du jeu choisit une carte.'
        : 'Le tirage est prêt. Le joueur sélectionné peut choisir une carte.',
    )
    return data
  }

  async function drawCard(cardIndex: number) {
    if (!supabase || !currentRoll || !user) return
    if (currentRoll.roll_type === '8' ? !isGameMaster : currentRoll.target_user_id !== user.id)
      return
    if (currentRoll.status !== 'pending') return
    const { error } = await supabase.rpc('mythoria_draw_card', {
      p_roll_id: currentRoll.id,
      p_card_index: cardIndex,
    })
    if (error) return flash(error.message)
    const [rollResult, cardResult] = await Promise.all([
      supabase.from('game_rolls').select('*').eq('id', currentRoll.id).single(),
      supabase
        .from('game_roll_cards')
        .select('roll_id,card_index,card_number,revealed_at')
        .eq('roll_id', currentRoll.id)
        .not('revealed_at', 'is', null),
    ])
    if (rollResult.data) {
      const updatedRoll = rollResult.data as GameRoll
      setGameRolls((current) => [
        updatedRoll,
        ...current.filter((roll) => roll.id !== updatedRoll.id),
      ])
    }
    if (cardResult.data) {
      const updatedCards = cardResult.data as GameRollCard[]
      setRevealedRollCards((current) => [
        ...current.filter((card) => card.roll_id !== currentRoll.id),
        ...updatedCards,
      ])
    }
  }

  async function toggleCharacterHidden(character: Character) {
    if (!supabase || !isGameMaster) return
    const { error } = await supabase
      .from('characters')
      .update({ is_hidden: !character.is_hidden })
      .eq('id', character.id)
    if (error) return flash(error.message)
    await loadData(false)
    flash(character.is_hidden ? 'Fiche à nouveau visible.' : 'Fiche cachée aux autres joueurs.')
  }

  function editSessionCharacter(character: Character) {
    if (!isGameMaster) return
    setSelectedCharacter(character)
    setEditingCharacter(character)
    setShowCharacterForm(true)
  }

  function manageSessionInventory(character: Character, item: Item | null = null) {
    if (!isGameMaster) return
    setSelectedCharacter(character)
    setEditingItem(item)
    setItemForm(true)
  }

  function editAdminCharacter(character: Character) {
    if (!isAdmin || page !== 'admin') return
    setSelectedCampaign(campaigns.find((campaign) => campaign.id === character.campaign_id) ?? null)
    setSelectedCharacter(character)
    setEditingCharacter(character)
    setShowCharacterForm(true)
  }

  function manageAdminInventory(character: Character, item: Item | null = null) {
    if (!isAdmin || page !== 'admin') return
    setSelectedCampaign(campaigns.find((campaign) => campaign.id === character.campaign_id) ?? null)
    setSelectedCharacter(character)
    setEditingItem(item)
    setItemForm(true)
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
    setSelectedRoom(
      rooms.find((room) => room.campaign_id === campaign.id && room.status !== 'finished') ?? null,
    )
  }
  const openCharacter = (character: Character) => {
    setSelectedCharacter(character)
    setSelectedCampaign(campaigns.find((c) => c.id === character.campaign_id) ?? null)
  }
  const activeItems = selectedCharacter
    ? items.filter((i) => i.character_id === selectedCharacter.id)
    : []
  const campaignRooms = selectedCampaign
    ? rooms.filter((room) => room.campaign_id === selectedCampaign.id)
    : []
  const sessionCharacters = selectedRoom
    ? roomPlayers
        .filter((entry) => entry.room_id === selectedRoom.id)
        .map((entry) => characters.find((character) => character.id === entry.character_id))
        .filter((character): character is Character => !!character)
    : []
  const canAccessSession =
    !!selectedRoom && selectedRoom.status === 'running' && (isAdmin || isRoomParticipant)
  const currentRoll = selectedRoom
    ? (gameRolls.find((roll) => roll.room_id === selectedRoom.id) ?? null)
    : null
  const selectedRollCharacter = currentRoll
    ? sessionCharacters.find((character) => character.id === currentRoll.target_character_id)
    : null
  const rollStatOptions: { key: GameRoll['stat_key']; label: string }[] = [
    { key: 'strength', label: 'Force' },
    { key: 'agility', label: 'Agilité' },
    { key: 'dexterity', label: 'Dextérité' },
    { key: 'resistance', label: 'Résistance' },
    { key: 'intelligence', label: 'Intelligence' },
    { key: 'perception', label: 'Perception' },
    { key: 'charisma', label: 'Charisme' },
  ]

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
          className={`nav-link ${page === 'lore' ? 'active' : ''}`}
          onClick={() => setPage('lore')}
        >
          <BookOpen size={17} /> Lore
        </button>
        <button
          className={`nav-link ${page === 'documents' ? 'active' : ''}`}
          onClick={() => {
            cancelImportantDocumentEdit()
            setPage('documents')
          }}
        >
          <FileText size={17} /> Documents importants
        </button>
        <button
          className={`nav-link ${page === 'roles' ? 'active' : ''}`}
          onClick={() => setPage('roles')}
        >
          <Crown size={17} /> Archétypes
        </button>
        {isAdmin && (
          <button
            className={`nav-link ${page === 'admin' ? 'active' : ''}`}
            onClick={() => setPage('admin')}
          >
            <Shield size={17} /> Administration <span className="admin-dot" />
          </button>
        )}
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
                  : page === 'roles'
                    ? 'ARCHÉTYPES'
                    : page === 'lore'
                      ? 'LORE'
                      : page === 'documents'
                        ? 'DOCUMENTS IMPORTANTS'
                        : page === 'session'
                        ? 'SESSION EN COURS'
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
                          <article
                            className="campaign-card campaign-card-clickable"
                            key={c.id}
                            role="button"
                            tabIndex={0}
                            aria-label={`Ouvrir la campagne ${c.name}`}
                            onClick={() => openCampaign(c)}
                            onKeyDown={(event) => {
                              if (event.key === 'Enter' || event.key === ' ') {
                                event.preventDefault()
                                openCampaign(c)
                              }
                            }}
                          >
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
                                <span className="text-button campaign-open-label">
                                  Ouvrir <ChevronRight size={15} />
                                </span>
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
                  <section className="room-panel">
                    <div className="room-panel-heading">
                      <div>
                        <p className="eyebrow">ESPACE DE PARTIE</p>
                        <h2>Salles de jeu</h2>
                        <p className="muted">
                          Rejoins une salle ouverte ou consulte les sessions de cette campagne.
                        </p>
                      </div>
                      {isAdmin && !campaignRooms.some((room) => room.status !== 'finished') && (
                        <button
                          className="primary-button"
                          onClick={() => void createRoom(selectedCampaign)}
                        >
                          <Plus size={15} /> Créer une salle
                        </button>
                      )}
                    </div>
                    {campaignRooms.length === 0 ? (
                      <p className="room-empty">Aucune salle n’a été créée pour cette campagne.</p>
                    ) : (
                      <div className="room-list">
                        {campaignRooms.map((room) => {
                          const joined = roomPlayers.some(
                            (entry) => entry.room_id === room.id && entry.user_id === user.id,
                          )
                          const participantCount = roomPlayers.filter(
                            (entry) => entry.room_id === room.id,
                          ).length
                          return (
                            <div className="room-row" key={room.id}>
                              <div className="room-status-icon">
                                {room.status === 'open' ? (
                                  <DoorOpen size={18} />
                                ) : room.status === 'running' ? (
                                  <Play size={18} />
                                ) : (
                                  <Lock size={18} />
                                )}
                              </div>
                              <div className="room-row-copy">
                                <strong>
                                  {room.status === 'open'
                                    ? 'Salle ouverte'
                                    : room.status === 'running'
                                      ? 'Session en cours'
                                      : 'Session terminée'}
                                </strong>
                                <span>
                                  {isAdmin || joined
                                    ? `${participantCount} joueur(s) inscrit(s)`
                                    : room.status === 'open'
                                      ? 'Inscriptions ouvertes'
                                      : 'Salle fermée aux inscriptions'}
                                  {room.status === 'open'
                                    ? ' · En attente du maître du jeu'
                                    : room.status === 'running'
                                      ? ' · La salle est fermée aux inscriptions'
                                      : ''}
                                </span>
                              </div>
                              {room.status === 'open' && isAdmin && (
                                <button
                                  className="primary-button"
                                  onClick={() => void startRoom(room)}
                                >
                                  <Play size={14} /> Lancer
                                </button>
                              )}
                              {room.status === 'open' &&
                                !isAdmin &&
                                (joined ? (
                                  <span className="room-waiting">Inscrit</span>
                                ) : (
                                  <button
                                    className="primary-button"
                                    disabled={!selectedCharacter}
                                    onClick={() => void joinRoom(room)}
                                  >
                                    <Users size={14} /> Rejoindre
                                  </button>
                                ))}
                              {room.status === 'running' && (isAdmin || joined) && (
                                <button
                                  className="primary-button"
                                  onClick={() => enterSession(room)}
                                >
                                  <DoorOpen size={14} /> Entrer
                                </button>
                              )}
                              {room.status === 'running' && !isAdmin && !joined && (
                                <span className="room-waiting">
                                  <Lock size={13} /> Fermée
                                </span>
                              )}
                              {room.status === 'finished' && (
                                <span className="room-waiting">Terminée</span>
                              )}
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </section>
                  {selectedCharacter ? (
                    <>
                      <div className="character-title">
                        <div>
                          <p className="eyebrow">VOTRE PERSONNAGE</p>
                          <h2>
                            {[selectedCharacter.last_name, selectedCharacter.first_name]
                              .filter(Boolean)
                              .join(' ') || selectedCharacter.name}
                          </h2>
                          {selectedCharacter.role_id && (
                            <p className="muted character-role">
                              {roles.find((role) => role.id === selectedCharacter.role_id)?.name ??
                                'Archétype inconnu'}
                            </p>
                          )}
                        </div>
                        {isGameMaster && (
                          <span className="gm-indicator">
                            <Crown size={13} /> Maître du jeu
                          </span>
                        )}
                      </div>
                      <div className="character-layout">
                        <section className="sheet-card">
                          <div className="card-kicker">
                            <ScrollText size={15} /> FICHE DE PERSONNAGE
                          </div>
                          <div className="character-description">
                            <p>{selectedCharacter.description || 'Aucune histoire renseignée.'}</p>
                            <div className="character-progression">
                              <span>
                                NIVEAU <strong>{selectedCharacter.level ?? 1}</strong>
                              </span>
                              <span>
                                EXPÉRIENCE <strong>{selectedCharacter.experience ?? 0}</strong>
                              </span>
                              <span className="purse-line">
                                BOURSE <strong>{selectedCharacter.gold ?? 0}</strong> pièces
                              </span>
                            </div>
                          </div>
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
                              ['AGILITÉ', selectedCharacter.agility],
                              ['DEXTÉRITÉ', selectedCharacter.dexterity],
                              ['RÉSISTANCE', selectedCharacter.resistance],
                              ['INTELLIGENCE', selectedCharacter.intelligence],
                              ['PERCEPTION', selectedCharacter.perception],
                              ['CHARISME', selectedCharacter.charisma],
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
                            <span className="muted tiny">Lecture seule</span>
                          </div>
                          {activeItems.length ? (
                            <div className="item-list">
                              {activeItems.map((item) => (
                                <div className="item-row" key={item.id}>
                                  <div className="item-glyph">
                                    <Package size={16} />
                                  </div>
                                  <div className="item-copy">
                                    <strong>
                                      {catalogItemFor(item)?.name ?? `Objet #${item.item_id}`}
                                    </strong>
                                    <span>
                                      {catalogItemFor(item)?.description || 'Sans description'}
                                    </span>
                                  </div>
                                  <span className="item-quantity">×{item.quantity}</span>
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
              {page === 'session' && selectedRoom && selectedCampaign && (
                <>
                  <button className="back-button" onClick={() => setPage('character')}>
                    <ArrowLeft size={15} /> Retour à la campagne
                  </button>
                  <div className="page-heading session-heading">
                    <div>
                      <p className="eyebrow">TABLE DE JEU • {selectedCampaign.name}</p>
                      <h1>
                        Session en cours<span className="gold-dot">.</span>
                      </h1>
                      <p className="muted">
                        {isGameMaster
                          ? 'Tu contarchétypes les personnages et les inventaires de cette campagne.'
                          : 'Les fiches et inventaires des participants sont partagés avec la table.'}
                      </p>
                    </div>
                    {isGameMaster && (
                      <button
                        className="secondary-button danger"
                        onClick={() => void finishRoom(selectedRoom)}
                      >
                        Terminer la session
                      </button>
                    )}
                  </div>
                  {!canAccessSession ? (
                    <div className="empty-state">
                      <Lock size={25} />
                      <h3>Cette session ne t’est pas accessible.</h3>
                      <p>Il faut avoir rejoint la salle avant son lancement.</p>
                    </div>
                  ) : (
                    <>
                      <section className="card-roll-panel">
                        <div className="card-roll-heading">
                          <div>
                            <div className="card-kicker">
                              <Dices size={15} /> JETS DE DÉS
                            </div>
                            <h2>Les cartes du destin</h2>
                            <p className="muted">
                              Le maître du jeu choisit le format du jet : classique, avancé ou
                              grande décision.
                            </p>
                          </div>
                          {currentRoll?.status === 'pending' && (
                            <span className="roll-status">En attente du tirage</span>
                          )}
                        </div>
                        {isGameMaster && (
                          <div className="roll-gm-controls">
                            <label className="roll-field">
                              <span>Version du jet</span>
                              <select
                                value={rollType}
                                onChange={(event) =>
                                  setRollType(event.target.value as '8' | '20' | '50')
                                }
                              >
                                <option value="20">Jet 20 — classique</option>
                                <option value="50">Jet 50 — avancé</option>
                                <option value="8">Jet 8 — grande décision</option>
                              </select>
                            </label>
                            <label className="roll-field">
                              <span>
                                {rollType === '8' ? 'Personnage concerné' : 'Joueur qui lance'}
                              </span>
                              <select
                                value={rollTargetCharacterId}
                                onChange={(event) => setRollTargetCharacterId(event.target.value)}
                              >
                                <option value="">
                                  {rollType === '8'
                                    ? 'Aucun personnage — décision collective'
                                    : 'Choisir un personnage'}
                                </option>
                                {sessionCharacters.map((character) => (
                                  <option key={character.id} value={character.id}>
                                    {[character.first_name, character.last_name]
                                      .filter(Boolean)
                                      .join(' ') || character.name}
                                  </option>
                                ))}
                              </select>
                            </label>
                            {rollType !== '8' && (
                              <label className="roll-field">
                                <span>Stat utilisée</span>
                                <select
                                  value={rollStatKey}
                                  onChange={(event) =>
                                    setRollStatKey(event.target.value as GameRoll['stat_key'])
                                  }
                                >
                                  {rollStatOptions.map((stat) => (
                                    <option key={stat.key} value={stat.key}>
                                      {stat.label}
                                    </option>
                                  ))}
                                </select>
                              </label>
                            )}
                            {rollType !== '8' && (
                              <label className="roll-field roll-modifier">
                                <span>Bonus / malus</span>
                                <input
                                  type="number"
                                  value={rollModifier}
                                  onChange={(event) => setRollModifier(Number(event.target.value))}
                                />
                              </label>
                            )}
                            <button
                              className="primary-button"
                              onClick={() => void createCardRoll()}
                              disabled={
                                rollSubmitting ||
                                (rollType !== '8' &&
                                  (!rollTargetCharacterId || sessionCharacters.length === 0))
                              }
                            >
                              <Dices size={15} />{' '}
                              {rollSubmitting ? 'Préparation…' : 'Préparer le jet'}
                            </button>
                          </div>
                        )}
                        {currentRoll ? (
                          <>
                            <div className="roll-summary">
                              <span>
                                <strong>
                                  {selectedRollCharacter
                                    ? [
                                        selectedRollCharacter.first_name,
                                        selectedRollCharacter.last_name,
                                      ]
                                        .filter(Boolean)
                                        .join(' ') || selectedRollCharacter.name
                                    : currentRoll.roll_type === '8'
                                      ? 'Décision collective'
                                      : 'Joueur sélectionné'}
                                </strong>
                                {' · '}
                                {currentRoll.roll_type === '8'
                                  ? 'Grande décision'
                                  : currentRoll.stat_label}
                              </span>
                              <span>
                                {currentRoll.roll_type === '8'
                                  ? 'Seuil fixe : '
                                  : `Stat : ${currentRoll.stat_value} · Modificateur : ${currentRoll.modifier > 0 ? '+' : ''}${currentRoll.modifier} · Seuil : `}
                                <strong>{currentRoll.threshold}</strong>
                              </span>
                            </div>
                            <div
                              className="roll-cards"
                              aria-label={`Les ${currentRoll.roll_type} cartes du tirage`}
                            >
                              {Array.from({ length: Number(currentRoll.roll_type) }, (_, index) => {
                                const cardIndex = index + 1
                                const revealed = revealedRollCards.find(
                                  (card) =>
                                    card.roll_id === currentRoll.id &&
                                    card.card_index === cardIndex,
                                )
                                const canDraw =
                                  currentRoll.status === 'pending' &&
                                  (currentRoll.roll_type === '8'
                                    ? isGameMaster
                                    : currentRoll.target_user_id === user.id)
                                return (
                                  <button
                                    className={`roll-card ${revealed ? `revealed reveal-${currentRoll.outcome === 'critical_success' || currentRoll.outcome === 'critical_failure' ? 'critical' : 'normal'}` : ''} ${canDraw ? 'selectable' : ''}`}
                                    key={cardIndex}
                                    onClick={() => void drawCard(cardIndex)}
                                    disabled={!canDraw || !!revealed}
                                    aria-label={
                                      revealed
                                        ? `Carte révélée : ${revealed.card_number}`
                                        : `Carte face cachée ${cardIndex}`
                                    }
                                  >
                                    {!revealed && (
                                      <i className="card-stars" aria-hidden="true">
                                        {cardStarFields[cardIndex - 1].map((star, starIndex) => (
                                          <i
                                            key={starIndex}
                                            style={{
                                              left: `${star.left}%`,
                                              top: `${star.top}%`,
                                              width: star.size,
                                              height: star.size,
                                              animationDelay: `${star.delay}s`,
                                            }}
                                          />
                                        ))}
                                      </i>
                                    )}
                                    {revealed ? revealed.card_number : <span>?</span>}
                                  </button>
                                )
                              })}
                            </div>
                            {currentRoll.status === 'pending' ? (
                              <p className="roll-hint">
                                {currentRoll.roll_type === '8'
                                  ? isGameMaster
                                    ? 'Grande décision : le maître du jeu choisit une carte.'
                                    : 'Les cartes sont visibles par tous. Le maître du jeu choisira une carte.'
                                  : currentRoll.target_user_id === user.id
                                    ? `C’est ton tour : choisis une seule des ${currentRoll.roll_type} cartes.`
                                    : 'Les cartes sont visibles par tous. Seul le joueur désigné peut choisir une carte.'}
                              </p>
                            ) : (
                              <div className={`roll-result outcome-${currentRoll.outcome}`}>
                                <strong>
                                  {currentRoll.outcome === 'critical_success'
                                    ? 'Réussite critique !'
                                    : currentRoll.outcome === 'critical_failure'
                                      ? 'Échec critique !'
                                      : currentRoll.outcome === 'success'
                                        ? 'Réussite !'
                                        : 'Échec'}
                                </strong>
                                <span>
                                  Carte {currentRoll.result_number} / {currentRoll.roll_type} ·
                                  Seuil {currentRoll.threshold}
                                </span>
                              </div>
                            )}
                          </>
                        ) : (
                          <p className="roll-empty">
                            {isGameMaster
                              ? 'Choisis une version, puis prépare le prochain jet.'
                              : 'Le maître du jeu n’a pas encore préparé de jet.'}
                          </p>
                        )}
                      </section>
                      <div className="session-roster-heading">
                        <div>
                          <h2>Groupe de la session</h2>
                          <p className="muted">
                            {sessionCharacters.length} personnage(s) dans la salle
                          </p>
                        </div>
                        {isGameMaster && (
                          <span className="gm-indicator">
                            <Crown size={14} /> Maître du jeu
                          </span>
                        )}
                      </div>
                      {sessionCharacters.length === 0 ? (
                        <div className="empty-state">
                          <Users size={25} />
                          <h3>Aucun participant trouvé.</h3>
                          <p>Les joueurs doivent rejoindre la salle avant son lancement.</p>
                        </div>
                      ) : (
                        <div className="session-character-grid">
                          {sessionCharacters.map((character) => {
                            const characterItems = items.filter(
                              (item) => item.character_id === character.id,
                            )
                            const roleName =
                              roles.find((role) => role.id === character.role_id)?.name ??
                              'Classe inconnue'
                            const characterName =
                              [character.last_name, character.first_name]
                                .filter(Boolean)
                                .join(' ') || character.name
                            return (
                              <article className="session-character-card" key={character.id}>
                                <div className="session-character-head">
                                  <div>
                                    <p className="eyebrow">{roleName}</p>
                                    <h3>{characterName}</h3>
                                    <span className="muted">
                                      {character.user_id === user.id
                                        ? 'Ton personnage'
                                        : 'Membre du groupe'}
                                    </span>
                                  </div>
                                  {isGameMaster && (
                                    <div className="session-character-actions">
                                      <button
                                        className="tiny-action"
                                        title="Modifier la fiche"
                                        onClick={() => editSessionCharacter(character)}
                                      >
                                        <Pencil size={15} />
                                      </button>
                                      <button
                                        className="tiny-action"
                                        title={
                                          character.is_hidden
                                            ? 'Rendre visible'
                                            : 'Cacher aux joueurs'
                                        }
                                        onClick={() => void toggleCharacterHidden(character)}
                                      >
                                        {character.is_hidden ? (
                                          <Eye size={15} />
                                        ) : (
                                          <EyeOff size={15} />
                                        )}
                                      </button>
                                    </div>
                                  )}
                                </div>
                                <p className="session-description">
                                  {character.description || 'Aucune histoire renseignée.'}
                                </p>
                                <div className="session-progression">
                                  <span>
                                    NIVEAU <strong>{character.level}</strong>
                                  </span>
                                  <span>
                                    EXPÉRIENCE <strong>{character.experience}</strong>
                                  </span>
                                  <span className="purse-line">
                                    BOURSE <strong>{character.gold ?? 0}</strong> pièces
                                  </span>
                                  {character.is_hidden && isGameMaster && (
                                    <span className="hidden-note">
                                      <EyeOff size={12} /> Cachée aux joueurs
                                    </span>
                                  )}
                                </div>
                                <div className="hp-block">
                                  <div className="hp-label">
                                    <span>POINTS DE VIE</span>
                                    <strong>
                                      {character.hp} / {character.max_hp}
                                    </strong>
                                  </div>
                                  <div className="hp-track">
                                    <div
                                      style={{
                                        width: `${Math.min(100, Math.max(0, (character.hp / Math.max(1, character.max_hp)) * 100))}%`,
                                      }}
                                    />
                                  </div>
                                </div>
                                <div className="stat-grid">
                                  {[
                                    ['FORCE', character.strength],
                                    ['AGILITÉ', character.agility],
                                    ['DEXTÉRITÉ', character.dexterity],
                                    ['RÉSISTANCE', character.resistance],
                                    ['INTELLIGENCE', character.intelligence],
                                    ['PERCEPTION', character.perception],
                                    ['CHARISME', character.charisma],
                                  ].map(([label, value]) => (
                                    <div className="stat-box" key={label}>
                                      <span>{label}</span>
                                      <strong>{value}</strong>
                                    </div>
                                  ))}
                                </div>
                                <div className="session-inventory">
                                  <div className="inventory-heading">
                                    <div className="card-kicker">
                                      <Package size={14} /> INVENTAIRE
                                    </div>
                                    {isGameMaster && (
                                      <button
                                        className="icon-button"
                                        title="Ajouter un objet"
                                        onClick={() => manageSessionInventory(character)}
                                      >
                                        <Plus size={16} />
                                      </button>
                                    )}
                                  </div>
                                  {characterItems.length ? (
                                    <div className="item-list">
                                      {characterItems.map((item) => (
                                        <div className="item-row" key={item.id}>
                                          <div className="item-glyph">
                                            <Package size={15} />
                                          </div>
                                          <div className="item-copy">
                                            <strong>
                                              {catalogItemFor(item)?.name ??
                                                `Objet #${item.item_id}`}
                                            </strong>
                                            <span>
                                              {catalogItemFor(item)?.description ||
                                                'Sans description'}
                                            </span>
                                          </div>
                                          <span className="item-quantity">×{item.quantity}</span>
                                          {isGameMaster && (
                                            <>
                                              <button
                                                className="tiny-action"
                                                title="Modifier la quantité"
                                                onClick={() =>
                                                  manageSessionInventory(character, item)
                                                }
                                              >
                                                <Pencil size={13} />
                                              </button>
                                              <button
                                                className="tiny-action"
                                                title="Retirer l’objet"
                                                onClick={() => void deleteItem(item.id)}
                                              >
                                                <Trash2 size={13} />
                                              </button>
                                            </>
                                          )}
                                        </div>
                                      ))}
                                    </div>
                                  ) : (
                                    <div className="inventory-empty">Inventaire vide.</div>
                                  )}
                                </div>
                              </article>
                            )
                          })}
                        </div>
                      )}
                    </>
                  )}
                </>
              )}
              {page === 'lore' && (
                <>
                  <div className="page-heading">
                    <div>
                      <p className="eyebrow">CHRONIQUES & SECRETS</p>
                      <h1>
                        Le Lore<span className="gold-dot">.</span>
                      </h1>
                      <p className="muted">
                        L’histoire, les lieux et les mystères de votre univers.
                      </p>
                    </div>
                    <div className="heading-icon">
                      <BookOpen size={23} />
                    </div>
                  </div>
                  {!loreEditing ? (
                    <div className="lore-sections">
                      {[
                        {
                          id: null,
                          campaign_id: null,
                          title: 'Lore général',
                          blocks:
                            lorePages.find((entry) => entry.campaign_id === null)?.blocks ?? [],
                        },
                        ...campaigns.map((campaign) => ({
                          id:
                            lorePages.find((entry) => entry.campaign_id === campaign.id)?.id ??
                            null,
                          campaign_id: campaign.id,
                          title: campaign.name,
                          blocks:
                            lorePages.find((entry) => entry.campaign_id === campaign.id)?.blocks ??
                            [],
                        })),
                      ].map((section) => (
                        <section className="lore-section" key={section.campaign_id ?? 'general'}>
                          <div className="lore-section-heading">
                            <div>
                              <p className="eyebrow">
                                {section.campaign_id ? 'CHRONIQUE DE CAMPAGNE' : 'UNIVERS'}
                              </p>
                              <h2>{section.title}</h2>
                            </div>
                            {isAdmin && (
                              <button
                                className="secondary-button"
                                onClick={() => {
                                  setLoreCampaignId(section.campaign_id ?? '')
                                  setLoreBlocks(section.blocks)
                                  setLoreEditing(true)
                                }}
                              >
                                <Pencil size={15} /> Modifier
                              </button>
                            )}
                          </div>
                          <div className="lore-document">
                            {section.blocks.length === 0 ? (
                              <div className="empty-state">
                                <BookOpen size={24} />
                                <p>
                                  {isAdmin
                                    ? 'Aucun contenu pour le moment. Clique sur Modifier pour écrire.'
                                    : 'Aucun contenu n’a encore été ajouté.'}
                                </p>
                              </div>
                            ) : (
                              section.blocks.map((block) => (
                                <section className={`lore-block lore-${block.type}`} key={block.id}>
                                  {block.type === 'heading' && <h2>{block.content}</h2>}
                                  {block.type === 'text' && (
                                    <p className="lore-paragraph">{block.content}</p>
                                  )}
                                  {block.type === 'image' && (
                                    <>
                                      {block.url && (
                                        <img
                                          className={`lore-image align-${block.align ?? 'center'} width-${block.width ?? 'large'}`}
                                          src={block.url}
                                          alt={block.caption || 'Illustration du Lore'}
                                        />
                                      )}
                                      {block.caption && (
                                        <p className="lore-caption">{block.caption}</p>
                                      )}
                                    </>
                                  )}
                                </section>
                              ))
                            )}
                          </div>
                        </section>
                      ))}
                    </div>
                  ) : (
                    <>
                      <div className="lore-toolbar">
                        <strong>
                          Modification :{' '}
                          {loreCampaignId
                            ? campaigns.find((campaign) => campaign.id === loreCampaignId)?.name
                            : 'Lore général'}
                        </strong>
                        {isAdmin && (
                          <>
                            <button
                              className="secondary-button"
                              onClick={() => {
                                setLoreEditing(false)
                                void loadData(false)
                              }}
                            >
                              Annuler
                            </button>
                            <button
                              className="primary-button"
                              onClick={saveLore}
                              disabled={loreSaving}
                            >
                              <Save size={15} /> {loreSaving ? 'Enregistrement…' : 'Enregistrer'}
                            </button>
                          </>
                        )}
                      </div>
                      {loreEditing && isAdmin && (
                        <div className="lore-add-toolbar">
                          <button
                            className="secondary-button"
                            onClick={() =>
                              setLoreBlocks((blocks) => [
                                ...blocks,
                                {
                                  id: crypto.randomUUID(),
                                  type: 'heading',
                                  content: 'Nouveau titre',
                                },
                              ])
                            }
                          >
                            <Heading size={15} /> Ajouter un titre
                          </button>
                          <button
                            className="secondary-button"
                            onClick={() =>
                              setLoreBlocks((blocks) => [
                                ...blocks,
                                { id: crypto.randomUUID(), type: 'text', content: '' },
                              ])
                            }
                          >
                            <Plus size={15} /> Ajouter un texte
                          </button>
                          <button
                            className="secondary-button"
                            onClick={() =>
                              setLoreBlocks((blocks) => [
                                ...blocks,
                                {
                                  id: crypto.randomUUID(),
                                  type: 'image',
                                  align: 'center',
                                  width: 'large',
                                },
                              ])
                            }
                          >
                            <ImageIcon size={15} /> Ajouter une image
                          </button>
                        </div>
                      )}
                      <div className="lore-document">
                        {loreBlocks.length === 0 && (
                          <div className="empty-state">
                            <BookOpen size={26} />
                            <h3>Les chroniques sont encore vierges.</h3>
                            <p>
                              {isAdmin
                                ? 'Active le mode modification pour commencer à écrire dans cette section.'
                                : 'Aucun contenu n’a encore été ajouté à cette section.'}
                            </p>
                          </div>
                        )}
                        {loreBlocks.map((block, index) => (
                          <section className={`lore-block lore-${block.type}`} key={block.id}>
                            {loreEditing && isAdmin && (
                              <div className="lore-block-tools">
                                <button
                                  className="tiny-action"
                                  title="Monter"
                                  disabled={index === 0}
                                  onClick={() => moveLoreBlock(index, -1)}
                                >
                                  ↑
                                </button>
                                <button
                                  className="tiny-action"
                                  title="Descendre"
                                  disabled={index === loreBlocks.length - 1}
                                  onClick={() => moveLoreBlock(index, 1)}
                                >
                                  ↓
                                </button>
                                <button
                                  className="tiny-action"
                                  title="Supprimer"
                                  onClick={() =>
                                    setLoreBlocks((blocks) =>
                                      blocks.filter((item) => item.id !== block.id),
                                    )
                                  }
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>
                            )}
                            {block.type === 'heading' &&
                              (loreEditing && isAdmin ? (
                                <input
                                  className="lore-heading-input"
                                  value={block.content ?? ''}
                                  onChange={(e) =>
                                    updateLoreBlock(block.id, { content: e.target.value })
                                  }
                                  placeholder="Titre de section"
                                />
                              ) : (
                                <h2>{block.content}</h2>
                              ))}
                            {block.type === 'text' &&
                              (loreEditing && isAdmin ? (
                                <textarea
                                  className="lore-text-input"
                                  rows={5}
                                  value={block.content ?? ''}
                                  onChange={(e) =>
                                    updateLoreBlock(block.id, { content: e.target.value })
                                  }
                                  placeholder="Écris ton texte ici…"
                                />
                              ) : (
                                <p className="lore-paragraph">{block.content}</p>
                              ))}
                            {block.type === 'image' && (
                              <>
                                {block.url ? (
                                  <img
                                    className={`lore-image align-${block.align ?? 'center'} width-${block.width ?? 'large'}`}
                                    src={block.url}
                                    alt={block.caption || 'Illustration du Lore'}
                                  />
                                ) : (
                                  <div className="lore-image-placeholder">
                                    <ImageIcon size={25} />
                                    <span>Image à ajouter</span>
                                  </div>
                                )}
                                {loreEditing && isAdmin && (
                                  <div className="lore-image-settings">
                                    <label className="lore-upload-label">
                                      Choisir une image
                                      <input
                                        type="file"
                                        accept="image/jpeg,image/png,image/webp,image/gif"
                                        onChange={(e) =>
                                          void uploadLoreImage(block.id, e.currentTarget.files?.[0])
                                        }
                                      />
                                    </label>
                                    <select
                                      aria-label="Alignement de l’image"
                                      value={block.align ?? 'center'}
                                      onChange={(e) =>
                                        updateLoreBlock(block.id, {
                                          align: e.target.value as LoreBlock['align'],
                                        })
                                      }
                                    >
                                      <option value="left">À gauche</option>
                                      <option value="center">Centré</option>
                                      <option value="right">À droite</option>
                                    </select>
                                    <select
                                      aria-label="Taille de l’image"
                                      value={block.width ?? 'large'}
                                      onChange={(e) =>
                                        updateLoreBlock(block.id, {
                                          width: e.target.value as LoreBlock['width'],
                                        })
                                      }
                                    >
                                      <option value="small">Petite</option>
                                      <option value="medium">Moyenne</option>
                                      <option value="large">Grande</option>
                                    </select>
                                  </div>
                                )}
                                {loreEditing && isAdmin ? (
                                  <input
                                    className="lore-caption-input"
                                    value={block.caption ?? ''}
                                    onChange={(e) =>
                                      updateLoreBlock(block.id, { caption: e.target.value })
                                    }
                                    placeholder="Légende de l’image (facultatif)"
                                  />
                                ) : (
                                  block.caption && <p className="lore-caption">{block.caption}</p>
                                )}
                              </>
                            )}
                          </section>
                        ))}
                      </div>
                    </>
                  )}
                </>
              )}
              {page === 'documents' && (
                <>
                  <div className="page-heading">
                    <div>
                      <p className="eyebrow">ARCHIVES DE CAMPAGNE</p>
                      <h1>
                        Documents importants<span className="gold-dot">.</span>
                      </h1>
                      <p className="muted">
                        Retrouvez les notes, règles, contrats et autres documents utiles à chaque aventure.
                      </p>
                    </div>
                    <div className="heading-icon">
                      <FileText size={23} />
                    </div>
                  </div>
                  {documentEditing && isAdmin ? (
                    <form className="important-document-editor" onSubmit={saveImportantDocument}>
                      <div className="important-document-editor-heading">
                        <div>
                          <p className="eyebrow">
                            {editingDocument ? 'MODIFICATION' : 'NOUVEAU DOCUMENT'}
                          </p>
                          <h2>
                            {campaigns.find((campaign) => campaign.id === documentCampaignId)?.name ??
                              'Campagne'}
                          </h2>
                        </div>
                      </div>
                      <label className="important-document-field">
                        <span>Nom du document</span>
                        <input
                          value={documentTitle}
                          onChange={(e) => setDocumentTitle(e.target.value)}
                          placeholder="Ex. Règles de la cité, Contrat de mission…"
                          maxLength={160}
                          required
                        />
                      </label>
                      <label className="important-document-field">
                        <span>Contenu</span>
                        <textarea
                          value={documentContent}
                          onChange={(e) => setDocumentContent(e.target.value)}
                          placeholder="Écris ici le contenu du document…"
                          rows={16}
                        />
                      </label>
                      <div className="important-document-form-actions">
                        <button
                          type="button"
                          className="secondary-button"
                          onClick={cancelImportantDocumentEdit}
                        >
                          Annuler
                        </button>
                        <button type="submit" className="primary-button" disabled={documentSaving}>
                          <Save size={15} /> {documentSaving ? 'Enregistrement…' : 'Enregistrer'}
                        </button>
                      </div>
                    </form>
                  ) : (
                    <div className="important-document-sections">
                      {campaigns.map((campaign) => {
                        const campaignDocuments = importantDocuments.filter(
                          (document) => document.campaign_id === campaign.id,
                        )
                        return (
                          <section className="important-document-section" key={campaign.id}>
                            <div className="important-document-section-heading">
                              <div>
                                <p className="eyebrow">CAMPAGNE</p>
                                <h2>{campaign.name}</h2>
                              </div>
                              {isAdmin && (
                                <button
                                  className="secondary-button"
                                  onClick={() => startNewImportantDocument(campaign.id)}
                                >
                                  <Plus size={15} /> Ajouter un document
                                </button>
                              )}
                            </div>
                            {campaignDocuments.length === 0 ? (
                              <div className="important-document-empty">
                                <FileText size={23} />
                                <p>
                                  {isAdmin
                                    ? 'Aucun document pour cette campagne. Tu peux en ajouter un.'
                                    : 'Aucun document important n’a encore été ajouté.'}
                                </p>
                              </div>
                            ) : (
                              <div className="important-document-grid">
                                {campaignDocuments.map((document) => (
                                  <article className="important-document-card" key={document.id}>
                                    <div className="important-document-card-heading">
                                      <div className="important-document-title">
                                        <FileText size={18} />
                                        <h3>{document.title}</h3>
                                      </div>
                                      {isAdmin && (
                                        <div className="important-document-actions">
                                          <button
                                            className="tiny-action"
                                            title="Modifier le document"
                                            onClick={() => startEditImportantDocument(document)}
                                          >
                                            <Pencil size={14} />
                                          </button>
                                          <button
                                            className="tiny-action"
                                            title="Supprimer le document"
                                            onClick={() => void deleteImportantDocument(document)}
                                          >
                                            <Trash2 size={14} />
                                          </button>
                                        </div>
                                      )}
                                    </div>
                                    <p className="important-document-content">
                                      {document.content || 'Ce document ne contient pas encore de texte.'}
                                    </p>
                                  </article>
                                ))}
                              </div>
                            )}
                          </section>
                        )
                      })}
                      {campaigns.length === 0 && (
                        <div className="empty-state">
                          <FileText size={25} />
                          <p>Crée d’abord une campagne pour y ajouter des documents importants.</p>
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
              {page === 'roles' && (
                <>
                  <div className="page-heading">
                    <div>
                      <p className="eyebrow">ARCHIVES DE MYTHORIA</p>
                      <h1>
                        Les archétypes<span className="gold-dot">.</span>
                      </h1>
                      <p className="muted">Découvrez les archétypes et leurs caractéristiques.</p>
                    </div>
                    <div className="heading-icon">
                      <Crown size={23} />
                    </div>
                  </div>
                  {roles.length ? (
                    <div className="role-grid">
                      {roles.map((role) => (
                        <article className="sheet-card role-card" key={role.id}>
                          <div className="card-kicker">
                            <Crown size={15} /> ARCHÉTYPE
                          </div>
                          <h2>{role.name}</h2>
                          <p className="muted">{role.description || 'Aucune description.'}</p>
                          <div className="stat-grid">
                            {[
                              ['PV MAX', role.max_hp],
                              ['FORCE', role.strength],
                              ['AGILITÉ', role.agility],
                              ['DEXTÉRITÉ', role.dexterity],
                              ['RÉSISTANCE', role.resistance],
                              ['INTELLIGENCE', role.intelligence],
                              ['PERCEPTION', role.perception],
                              ['CHARISME', role.charisma],
                            ].map(([label, value]) => (
                              <div className="stat-box" key={label}>
                                <span>{label}</span>
                                <strong>{value}</strong>
                              </div>
                            ))}
                          </div>
                        </article>
                      ))}
                    </div>
                  ) : (
                    <div className="empty-state">
                      <h3>Aucun archétype disponible.</h3>
                      <p>Les archétypes seront ajoutés par un administrateur.</p>
                    </div>
                  )}
                </>
              )}
              {page === 'admin' && !isAdmin && (
                <div className="empty-state">
                  <h3>Accès refusé.</h3>
                  <p>Cette section est réservée aux administrateurs.</p>
                  <button className="primary-button" onClick={() => setPage('campaigns')}>
                    Retour aux campagnes
                  </button>
                </div>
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
                      <span>OBJETS EN INVENTAIRE</span>
                      <strong>{items.length}</strong>
                    </div>
                    <div>
                      <span>ARCHÉTYPES</span>
                      <strong>{roles.length}</strong>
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
                      <h2>Catalogue d’objets</h2>
                      <p className="muted">Objets partagés, référencés par identifiant unique.</p>
                    </div>
                    <button
                      className="primary-button"
                      onClick={() => {
                        setCatalogForm('item')
                        setEditingCatalogId(null)
                      }}
                    >
                      <Plus size={16} /> Nouvel objet
                    </button>
                  </div>
                  <div className="admin-table">
                    {itemCatalog.map((item) => (
                      <div className="admin-row" key={item.id}>
                        <div className="table-thumb">
                          <Package size={16} />
                        </div>
                        <div className="table-main">
                          <strong>{item.name}</strong>
                          <span>
                            {item.description || 'Sans description'} · ID {item.id}
                          </span>
                        </div>
                        <button
                          className="tiny-action"
                          onClick={() => {
                            setCatalogForm('item')
                            setEditingCatalogId(item.id)
                          }}
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          className="tiny-action"
                          onClick={() => deleteCatalog('item', item.id)}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    ))}
                  </div>
                  <div className="admin-section-head character-admin-head">
                    <div>
                      <h2>Catalogue des archétypes</h2>
                      <p className="muted">Archétypes et statistiques de référence.</p>
                    </div>
                    <button
                      className="primary-button"
                      onClick={() => {
                        setCatalogForm('role')
                        setEditingCatalogId(null)
                      }}
                    >
                      <Plus size={16} /> Nouveau archétype
                    </button>
                  </div>
                  <div className="admin-table">
                    {roles.map((role) => (
                      <div className="admin-row" key={role.id}>
                        <div className="table-thumb">
                          <Crown size={16} />
                        </div>
                        <div className="table-main">
                          <strong>{role.name}</strong>
                          <span>{role.description || 'Sans description'}</span>
                        </div>
                        <button
                          className="tiny-action"
                          onClick={() => {
                            setCatalogForm('role')
                            setEditingCatalogId(role.id)
                          }}
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          className="tiny-action"
                          onClick={() => deleteCatalog('role', role.id)}
                        >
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
                        <button
                          className="tiny-action"
                          title="Modifier la fiche"
                          onClick={() => editAdminCharacter(ch)}
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          className="tiny-action"
                          title="Ajouter un objet à l’inventaire"
                          onClick={() => manageAdminInventory(ch)}
                        >
                          <Package size={15} />
                        </button>
                        <div className="admin-character-inventory">
                          {items
                            .filter((item) => item.character_id === ch.id)
                            .map((item) => (
                              <div className="admin-inventory-item" key={item.id}>
                                <span>
                                  {catalogItemFor(item)?.name ?? 'Objet'} ×{item.quantity}
                                </span>
                                <button
                                  className="tiny-action"
                                  title="Modifier l’objet"
                                  onClick={() => manageAdminInventory(ch, item)}
                                >
                                  <Pencil size={13} />
                                </button>
                                <button
                                  className="tiny-action"
                                  title="Retirer l’objet"
                                  onClick={() => void deleteItem(item.id)}
                                >
                                  <Trash2 size={13} />
                                </button>
                              </div>
                            ))}
                          {items.every((item) => item.character_id !== ch.id) && (
                            <span className="muted admin-inventory-empty">Inventaire vide</span>
                          )}
                        </div>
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
            <Field label="Importer une image (5 Mo maximum)">
              <input
                name="cover_file"
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
              />
            </Field>
            <Field label="Ou URL de l’image de couverture">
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
            <Field label="Nom">
              <input
                name="last_name"
                required
                maxLength={60}
                defaultValue={editingCharacter?.last_name ?? ''}
              />
            </Field>
            <Field label="Prénom">
              <input
                name="first_name"
                required
                maxLength={60}
                defaultValue={editingCharacter?.first_name ?? ''}
              />
            </Field>
            <Field label="Classe">
              <select
                name="role_id"
                required
                disabled={!!editingCharacter}
                defaultValue={editingCharacter?.role_id ?? ''}
                onChange={(e) => {
                  const role = roles.find((entry) => entry.id === Number(e.currentTarget.value))
                  const form = e.currentTarget.form
                  if (!role || !form) return
                  ;(
                    [
                      'max_hp',
                      'strength',
                      'agility',
                      'dexterity',
                      'resistance',
                      'intelligence',
                      'perception',
                      'charisma',
                    ] as const
                  ).forEach((key) => {
                    const field = form.elements.namedItem(key) as HTMLInputElement | null
                    if (field) field.value = String(role[key])
                  })
                  const hpField = form.elements.namedItem('hp') as HTMLInputElement | null
                  if (hpField && !editingCharacter) hpField.value = String(role.max_hp)
                }}
              >
                <option value="" disabled>
                  Choisir une classe
                </option>
                {roles.map((role) => (
                  <option value={role.id} key={role.id}>
                    {role.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Description / Histoire">
              <textarea
                name="description"
                rows={3}
                defaultValue={editingCharacter?.description ?? ''}
              />
            </Field>
            <div className="form-grid character-form-stats">
              <Field label="Points de vies max">
                <input
                  name="max_hp"
                  type="number"
                  readOnly={!isGameMaster && !(isAdmin && page === 'admin')}
                  defaultValue={
                    editingCharacter?.max_hp ??
                    roles.find((role) => role.id === editingCharacter?.role_id)?.max_hp ??
                    0
                  }
                />
              </Field>
              <Field label="Points de vie actuels">
                <input
                  name="hp"
                  type="number"
                  min="0"
                  max="9999"
                  required
                  readOnly={!isGameMaster && !(isAdmin && page === 'admin')}
                  defaultValue={editingCharacter?.hp ?? 0}
                />
              </Field>
              <Field label="Niveau">
                <input
                  name="level"
                  type="number"
                  min="1"
                  max="9999"
                  required
                  readOnly={!isGameMaster && !(isAdmin && page === 'admin')}
                  defaultValue={editingCharacter?.level ?? 1}
                />
              </Field>
              <Field label="Expérience">
                <input
                  name="experience"
                  type="number"
                  min="0"
                  max="999999999"
                  required
                  readOnly={!isGameMaster && !(isAdmin && page === 'admin')}
                  defaultValue={editingCharacter?.experience ?? 0}
                />
              </Field>
              {(isGameMaster || (isAdmin && page === 'admin')) && editingCharacter && (
                <Field label="Bourse (pièces)">
                  <input
                    name="gold"
                    type="number"
                    min="0"
                    max="999999999"
                    required
                    defaultValue={editingCharacter.gold ?? 0}
                  />
                </Field>
              )}
              {(
                [
                  ['strength', 'Force'],
                  ['agility', 'Agilité'],
                  ['dexterity', 'Dextérité'],
                  ['resistance', 'Résistance'],
                  ['intelligence', 'Intelligence'],
                  ['perception', 'Perception'],
                  ['charisma', 'Charisme'],
                ] as const
              ).map(([name, label]) => (
                <Field label={label} key={name}>
                  <input
                    name={name}
                    type="number"
                    readOnly={!isGameMaster && !(isAdmin && page === 'admin')}
                    defaultValue={editingCharacter?.[name] ?? 0}
                  />
                </Field>
              ))}
            </div>
            <div className="modal-actions">
              <button
                type="button"
                className="secondary-button"
                onClick={() => {
                  setShowCharacterForm(false)
                  setEditingCharacter(null)
                }}
              >
                Annuler
              </button>
              <button className="primary-button" disabled={roles.length === 0}>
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
            {itemCatalog.length === 0 && (
              <p className="muted">
                Le catalogue est vide. Un administrateur doit d’abord créer des objets.
              </p>
            )}
            <Field label="Objet du catalogue">
              <select name="item_id" required defaultValue={editingItem?.item_id ?? ''}>
                <option value="" disabled>
                  Choisir un objet
                </option>
                {itemCatalog.map((item) => (
                  <option value={item.id} key={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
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
              <button className="primary-button" disabled={itemCatalog.length === 0}>
                <Save size={15} /> Enregistrer
              </button>
            </div>
          </form>
        </Modal>
      )}
      {catalogForm && (
        <Modal
          title={`${editingCatalogId === null ? 'Créer' : 'Modifier'} ${catalogForm === 'item' ? 'un objet' : 'un archétype'}`}
          onClose={() => {
            setCatalogForm(null)
            setEditingCatalogId(null)
          }}
        >
          <form onSubmit={saveCatalog}>
            <Field label="Nom">
              <input
                name="name"
                required
                maxLength={80}
                defaultValue={
                  catalogForm === 'item'
                    ? itemCatalog.find((x) => x.id === editingCatalogId)?.name
                    : roles.find((x) => x.id === editingCatalogId)?.name
                }
              />
            </Field>
            <Field label="Description">
              <textarea
                name="description"
                rows={3}
                defaultValue={
                  catalogForm === 'item'
                    ? itemCatalog.find((x) => x.id === editingCatalogId)?.description
                    : roles.find((x) => x.id === editingCatalogId)?.description
                }
              />
            </Field>
            {catalogForm === 'role' && (
              <div className="form-grid">
                {(
                  [
                    ['max_hp', 'Points de vies max'],
                    ['strength', 'Force'],
                    ['agility', 'Agilité'],
                    ['dexterity', 'Dextérité'],
                    ['resistance', 'Résistance'],
                    ['intelligence', 'Intelligence'],
                    ['perception', 'Perception'],
                    ['charisma', 'Charisme'],
                  ] as const
                ).map(([name, label]) => (
                  <Field label={label} key={name}>
                    <input
                      name={name}
                      type="number"
                      min="0"
                      max="9999"
                      required
                      defaultValue={roles.find((x) => x.id === editingCatalogId)?.[name] ?? 10}
                    />
                  </Field>
                ))}
              </div>
            )}
            <div className="modal-actions">
              <button
                type="button"
                className="secondary-button"
                onClick={() => setCatalogForm(null)}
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
