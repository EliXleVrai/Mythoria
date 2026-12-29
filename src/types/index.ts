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
  gold: number
  strength: number
  agility: number
  dexterity: number
  resistance: number
  intelligence: number
  perception: number
  charisma: number
  role_id: number | null
  is_hidden: boolean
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
  intelligence: number
  perception: number
  charisma: number
}

export type Item = {
  id: string
  character_id: string
  item_id: number
  quantity: number
  item_catalog?: CatalogItem | CatalogItem[] | null
}

export type Profile = {
  id: string
  role: 'admin' | 'user'
  display_name: string | null
  avatar_url: string | null
}

export type GameRoom = {
  id: string
  campaign_id: string
  created_by: string
  status: 'open' | 'running' | 'finished'
  created_at: string
  started_at: string | null
  finished_at: string | null
}

export type GameRoomPlayer = {
  id: string
  room_id: string
  user_id: string
  character_id: string
  joined_at: string
}

export type GameRoll = {
  id: string
  roll_type: '8' | '20' | '50'
  room_id: string
  created_by: string
  target_character_id: string | null
  target_user_id: string
  stat_key:
    'strength' | 'agility' | 'dexterity' | 'resistance' | 'intelligence' | 'perception' | 'charisma'
  stat_label: string
  stat_value: number
  modifier: number
  threshold: number
  status: 'pending' | 'resolved' | 'cancelled'
  selected_card_index: number | null
  result_number: number | null
  outcome: 'critical_success' | 'success' | 'failure' | 'critical_failure' | null
  created_at: string
  drawn_at: string | null
}

export type GameRollCard = {
  roll_id: string
  card_index: number
  card_number: number
  revealed_at: string
}

export type ImportantDocument = {
  id: string
  campaign_id: string
  title: string
  content: string
  created_at: string
  updated_at: string
  updated_by: string | null
}
