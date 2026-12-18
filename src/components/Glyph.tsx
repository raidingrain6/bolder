import {
  Activity, Award, Ban, BicepsFlexed, BookOpen, Brain, Briefcase, CalendarCheck, CalendarDays, ChartNoAxesColumnIncreasing,
  CircleCheck, CircleDot, CircleHelp, Cloud, Coffee, Compass, Droplet, Ear, Eye, EyeOff, Flag, FlaskConical, Flame,
  Flashlight, Flower2, Footprints, GraduationCap, Hand, HandHeart, Handshake, Hash, Headphones, Heart, Laugh, Leaf, Library,
  Lightbulb, Lock, LockOpen, Medal, Megaphone, MessageCircle, Mic, Mountain, NotebookPen, PartyPopper, PersonStanding,
  Phone, Radio, RefreshCw, Repeat, Rocket, Search, Shield, Smile, Sparkles, Sprout, Square, Star, Stethoscope,
  Sun, Target, TrendingUp, Trophy, Undo2, Users, Utensils, Waves, Wind, Zap, TriangleAlert, Settings2, Microscope,
  TreeDeciduous, Circle, ArrowUpRight, type LucideIcon,
} from 'lucide-react'

// One icon set for the whole app. Content files still name icons with an emoji (easy to read
// and edit); this is the single place that turns each one into a Lucide line icon.
const MAP: Record<string, LucideIcon> = {
  '✋': Hand, '🙋': Hand, '👋': Hand, '💬': MessageCircle, '🗣️': Megaphone, '🎤': Mic, '🪜': ChartNoAxesColumnIncreasing,
  '🧪': FlaskConical, '🤝': Handshake, '🛡️': Shield, '💼': Briefcase, '💗': Heart, '💛': Heart, '🍃': Leaf, '🌿': Leaf,
  '🧭': Compass, '🧠': Brain, '🤲': HandHeart, '📞': Phone, '☎️': Phone, '📚': Library, '📖': BookOpen, '📅': CalendarDays,
  '🗓️': CalendarCheck, '👥': Users, '🌱': Sprout, '☁️': Cloud, '🩺': Stethoscope, '🧘': Flower2, '🧍': PersonStanding,
  '🙈': EyeOff, '🙃': Smile, '😄': Laugh, '🔦': Flashlight, '🔥': Flame, '🔟': Hash, '🔓': LockOpen, '🔒': Lock,
  '🔍': Search, '🔄': RefreshCw, '🔁': Repeat, '📝': NotebookPen, '📈': TrendingUp, '💪': BicepsFlexed, '💧': Droplet,
  '💥': Zap, '💡': Lightbulb, '👣': Footprints, '👂': Ear, '👁️': Eye, '👀': Eye, '🏅': Medal, '🏆': Trophy, '🏁': Flag,
  '🎯': Target, '🎓': GraduationCap, '🎉': PartyPopper, '🍽️': Utensils, '🌬️': Wind, '🌟': Sparkles, '✨': Sparkles,
  '⭐': Star, '🌊': Waves, '🌀': Activity, '⬜': Square, '❓': CircleHelp, '✅': CircleCheck, '⛰️': Mountain, '☕': Coffee,
  '↩️': Undo2, '🎧': Headphones, '🚀': Rocket, '🛰️': Radio, '⏺️': CircleDot, '☀️': Sun, '🌸': Flower2, '🏮': Sparkles,
  '💤': Cloud, '🎙️': Mic, '🚫': Ban, '🥇': Award, '⚠️': TriangleAlert, '⚙️': Settings2, '🔬': Microscope,
  '❤️': Heart, '🌳': TreeDeciduous, '⚪': Circle, '↗': ArrowUpRight,
}

export function hasGlyph(e: string): boolean { return e in MAP }

/** Renders a content icon. Sized to the surrounding text by default. */
export function Glyph({ e, size = '1.15em', className = '' }: { e: string; size?: number | string; className?: string }) {
  const Icon = MAP[e]
  if (!Icon) return null
  return <Icon className={`glyph ${className}`} size={size} strokeWidth={1.75} aria-hidden focusable={false} />
}
