import { PanelsTopLeft, LayoutDashboard, Newspaper, SquarePen, BriefcaseBusiness, User, Users,
  House, FileText, ShieldCheck, Image, Mail, Settings, ClipboardList, LockKeyhole,
  Bell, ArrowRight, ClipboardCheck, Clock, Search, LogOut, Eye, EyeOff, Sun, Moon, Menu, X, CalendarDays, Plus, Check, Award } from 'lucide-static';

// Only trusted, bundled SVG markup reaches EJS; callers choose from this fixed map.
const icons = { production: PanelsTopLeft, press_asset: FileText, media_partner: PanelsTopLeft, overview: LayoutDashboard, news: Newspaper,
  blog: SquarePen, career: BriefcaseBusiness, team: Users, user: User, home: House, page: FileText,
  legal: ShieldCheck, media: Image, enquiries: Mail, settings: Settings, audit: ClipboardList, award: Award,
  password: LockKeyhole, bell: Bell, external: ArrowRight, review: ClipboardCheck,
  followup: Clock, search: Search, logout: LogOut, eye: Eye, 'eye-off': EyeOff, sun: Sun, moon: Moon, menu: Menu, close: X, calendar: CalendarDays, plus: Plus, check: Check };
const markup = Object.fromEntries(Object.entries(icons).map(([name, svg]) => [name,
  svg.replace('class="lucide ', 'aria-hidden="true" focusable="false" class="ui-icon lucide ')
    .replace('stroke-width="2"', 'stroke-width="1.6"')]));
export const adminIcon = name => markup[name] || markup.page;
