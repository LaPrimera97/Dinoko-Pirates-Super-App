import type { ComponentType } from 'react';
import type { StyleProp, TextStyle } from 'react-native';
import { Ionicons as RawIonicons } from '@expo/vector-icons';
import type { IconProps, IconWeight } from 'phosphor-react-native';
import { ArrowLeftIcon } from 'phosphor-react-native/src/icons/ArrowLeft';
import { ArrowSquareOutIcon } from 'phosphor-react-native/src/icons/ArrowSquareOut';
import { ArrowsOutIcon } from 'phosphor-react-native/src/icons/ArrowsOut';
import { BagIcon } from 'phosphor-react-native/src/icons/Bag';
import { BellIcon } from 'phosphor-react-native/src/icons/Bell';
import { CalendarBlankIcon } from 'phosphor-react-native/src/icons/CalendarBlank';
import { CameraIcon } from 'phosphor-react-native/src/icons/Camera';
import { CaretDownIcon } from 'phosphor-react-native/src/icons/CaretDown';
import { CaretLeftIcon } from 'phosphor-react-native/src/icons/CaretLeft';
import { CaretRightIcon } from 'phosphor-react-native/src/icons/CaretRight';
import { CaretUpIcon } from 'phosphor-react-native/src/icons/CaretUp';
import { ChatCircleDotsIcon } from 'phosphor-react-native/src/icons/ChatCircleDots';
import { ChatCircleIcon } from 'phosphor-react-native/src/icons/ChatCircle';
import { CheckCircleIcon } from 'phosphor-react-native/src/icons/CheckCircle';
import { CheckIcon } from 'phosphor-react-native/src/icons/Check';
import { ClockIcon } from 'phosphor-react-native/src/icons/Clock';
import { CloudSlashIcon } from 'phosphor-react-native/src/icons/CloudSlash';
import { DotsThreeIcon } from 'phosphor-react-native/src/icons/DotsThree';
import { DotsThreeVerticalIcon } from 'phosphor-react-native/src/icons/DotsThreeVertical';
import { DownloadIcon } from 'phosphor-react-native/src/icons/Download';
import { EnvelopeIcon } from 'phosphor-react-native/src/icons/Envelope';
import { EyeIcon } from 'phosphor-react-native/src/icons/Eye';
import { FileTextIcon } from 'phosphor-react-native/src/icons/FileText';
import { FilmSlateIcon } from 'phosphor-react-native/src/icons/FilmSlate';
import { FireIcon } from 'phosphor-react-native/src/icons/Fire';
import { FlagIcon } from 'phosphor-react-native/src/icons/Flag';
import { GearIcon } from 'phosphor-react-native/src/icons/Gear';
import { HeartIcon } from 'phosphor-react-native/src/icons/Heart';
import { HouseIcon } from 'phosphor-react-native/src/icons/House';
import { ImageIcon } from 'phosphor-react-native/src/icons/Image';
import { ImagesIcon } from 'phosphor-react-native/src/icons/Images';
import { InfoIcon } from 'phosphor-react-native/src/icons/Info';
import { LinkIcon } from 'phosphor-react-native/src/icons/Link';
import { ListIcon } from 'phosphor-react-native/src/icons/List';
import { MagnifyingGlassIcon } from 'phosphor-react-native/src/icons/MagnifyingGlass';
import { MapPinIcon } from 'phosphor-react-native/src/icons/MapPin';
import { MegaphoneIcon } from 'phosphor-react-native/src/icons/Megaphone';
import { MicrophoneIcon } from 'phosphor-react-native/src/icons/Microphone';
import { MinusIcon } from 'phosphor-react-native/src/icons/Minus';
import { MusicNotesIcon } from 'phosphor-react-native/src/icons/MusicNotes';
import { SparkleIcon } from 'phosphor-react-native/src/icons/Sparkle';
import { TruckIcon } from 'phosphor-react-native/src/icons/Truck';
import { UserCircleIcon } from 'phosphor-react-native/src/icons/UserCircle';
import { PaperPlaneRightIcon } from 'phosphor-react-native/src/icons/PaperPlaneRight';
import { PauseIcon } from 'phosphor-react-native/src/icons/Pause';
import { PencilSimpleIcon } from 'phosphor-react-native/src/icons/PencilSimple';
import { PhoneIcon } from 'phosphor-react-native/src/icons/Phone';
import { PlayIcon } from 'phosphor-react-native/src/icons/Play';
import { PlusIcon } from 'phosphor-react-native/src/icons/Plus';
import { ReceiptIcon } from 'phosphor-react-native/src/icons/Receipt';
import { ShareNetworkIcon } from 'phosphor-react-native/src/icons/ShareNetwork';
import { SquaresFourIcon } from 'phosphor-react-native/src/icons/SquaresFour';
import { StorefrontIcon } from 'phosphor-react-native/src/icons/Storefront';
import { TagIcon } from 'phosphor-react-native/src/icons/Tag';
import { TrashIcon } from 'phosphor-react-native/src/icons/Trash';
import { UserIcon } from 'phosphor-react-native/src/icons/User';
import { UsersIcon } from 'phosphor-react-native/src/icons/Users';
import { VideoCameraIcon } from 'phosphor-react-native/src/icons/VideoCamera';
import { WarningCircleIcon } from 'phosphor-react-native/src/icons/WarningCircle';
import { WarningIcon } from 'phosphor-react-native/src/icons/Warning';
import { XCircleIcon } from 'phosphor-react-native/src/icons/XCircle';
import { XIcon } from 'phosphor-react-native/src/icons/X';

type GlyphName = keyof typeof RawIonicons.glyphMap;
type Entry = { C: ComponentType<IconProps>; w?: IconWeight };

const MAP: Record<string, Entry> = {
  home: { C: HouseIcon },
  film: { C: FilmSlateIcon },
  flame: { C: FireIcon },
  grid: { C: SquaresFourIcon },
  calendar: { C: CalendarBlankIcon },
  person: { C: UserIcon },
  'person-circle': { C: UserCircleIcon },
  sparkles: { C: SparkleIcon },
  'paper-plane': { C: PaperPlaneRightIcon },
  people: { C: UsersIcon },
  heart: { C: HeartIcon },
  chatbubble: { C: ChatCircleIcon },
  'chatbubble-ellipses': { C: ChatCircleDotsIcon },
  'checkmark-circle': { C: CheckCircleIcon },
  'close-circle': { C: XCircleIcon },
  'alert-circle': { C: WarningCircleIcon },
  'information-circle': { C: InfoIcon },
  warning: { C: WarningIcon },
  'cloud-offline': { C: CloudSlashIcon },
  videocam: { C: VideoCameraIcon },
  'document-text': { C: FileTextIcon },
  'bag-handle': { C: BagIcon },
  receipt: { C: ReceiptIcon },
  location: { C: MapPinIcon },
  call: { C: PhoneIcon },
  mail: { C: EnvelopeIcon },
  camera: { C: CameraIcon },
  image: { C: ImageIcon },
  images: { C: ImagesIcon },
  mic: { C: MicrophoneIcon },
  trash: { C: TrashIcon },
  open: { C: ArrowSquareOutIcon },
  expand: { C: ArrowsOutIcon },
  play: { C: PlayIcon },
  pause: { C: PauseIcon },
  send: { C: PaperPlaneRightIcon },
  notifications: { C: BellIcon },
  flag: { C: FlagIcon },
  storefront: { C: StorefrontIcon },
  cube: { C: TruckIcon },
  settings: { C: GearIcon },
  megaphone: { C: MegaphoneIcon },
  pricetag: { C: TagIcon },
  time: { C: ClockIcon },
  eye: { C: EyeIcon },
  create: { C: PencilSimpleIcon },
  'musical-notes': { C: MusicNotesIcon },
  add: { C: PlusIcon, w: 'bold' },
  remove: { C: MinusIcon, w: 'bold' },
  close: { C: XIcon, w: 'bold' },
  checkmark: { C: CheckIcon, w: 'bold' },
  menu: { C: ListIcon, w: 'bold' },
  search: { C: MagnifyingGlassIcon, w: 'bold' },
  link: { C: LinkIcon, w: 'bold' },
  download: { C: DownloadIcon, w: 'bold' },
  'share-social': { C: ShareNetworkIcon, w: 'bold' },
  'arrow-back': { C: ArrowLeftIcon, w: 'bold' },
  'chevron-back': { C: CaretLeftIcon, w: 'bold' },
  'chevron-forward': { C: CaretRightIcon, w: 'bold' },
  'chevron-down': { C: CaretDownIcon, w: 'bold' },
  'chevron-up': { C: CaretUpIcon, w: 'bold' },
  'ellipsis-vertical': { C: DotsThreeVerticalIcon, w: 'bold' },
  'ellipsis-horizontal': { C: DotsThreeIcon, w: 'bold' },
};

type Props = {
  name: GlyphName;
  size?: number;
  color?: string;
  style?: StyleProp<TextStyle>;
  weight?: IconWeight;
};

export function Icon({ name, size = 24, color = '#ffffff', style, weight }: Props) {
  const outline = name.endsWith('-outline');
  const base = outline ? name.slice(0, -8) : name;
  const entry = MAP[base];
  if (!entry) {
    return <RawIonicons name={name} size={size} color={color} style={style} />;
  }
  const C = entry.C;
  return (
    <C
      size={size}
      color={color}
      weight={weight ?? entry.w ?? (outline ? 'bold' : 'fill')}
      style={style as IconProps['style']}
    />
  );
}

Icon.glyphMap = RawIonicons.glyphMap;
