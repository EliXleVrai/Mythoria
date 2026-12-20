export type Campaign = {
  id: string
  name: string
  description: string
  cover_url: string | null
  created_at: string
}

export type Character = {
  id: string
  campaign_id: string
  user_id: string
  name: string
  last_name: string
  first_name: string
  description: string
  hp: number
  max_hp: number
  level: number
  experience: number
  strength: number
  agility: number
  dexterity: number
  resistance: number
  charisma: number
  role_id: number | null
}

export type CatalogItem = { id: number; name: string; description: string }

export type Role = {
  id: number
  name: string
  description: string
  hp: number
  max_hp: number
  strength: number
  agility: number
  dexterity: number
  resistance: number
  charisma: number
}

export type Item = {
  id: string
  character_id: string
  item_id: number
  quantity: number
  item_catalog?: CatalogItem[] | null
}

export type Profile = {
  id: string
  role: 'admin' | 'user'
  display_name: string | null
  avatar_url: string | null
}
