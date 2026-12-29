import { ExternalLink, MapPin, Navigation } from 'lucide-react';
import { buildMapLinks } from '../lib/maps';

interface VenueMapLinkProps {
  venue?: string;
  venueAddress?: string;
  zh?: boolean;
  variant?: 'compact' | 'card';
  onNavigate?: () => void;
}

export function VenueMapLink({
  venue = '',
  venueAddress = '',
  zh = false,
  variant = 'compact',
  onNavigate,
}: VenueMapLinkProps) {
  const cleanVenue = venue.trim();
  const cleanAddr = venueAddress.trim();
  if (!cleanVenue && !cleanAddr) return null;

  const links = buildMapLinks(cleanAddr, cleanVenue);
  if (!links) return null;

  const primaryLabel = cleanVenue || cleanAddr;
  const secondaryAddr = cleanVenue && cleanAddr && cleanVenue !== cleanAddr ? cleanAddr : '';

  if (variant === 'card') {
    return (
      <div className="mt-4 rounded-xl border border-[#E6DFD3] bg-white px-4 py-3.5 shadow-2xs">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#8A8379]">
              <MapPin className="h-3.5 w-3.5 text-[#C42026]" />
              <span>{zh ? '活动地点与导航' : 'Venue & GPS Directions'}</span>
            </div>
            <a
              href={links.primaryUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={onNavigate}
              className="mt-1 inline-flex items-center gap-1.5 text-sm font-semibold text-[#181715] hover:text-[#C42026] transition-colors"
            >
              <span>{primaryLabel}</span>
              <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[#C42026]" />
            </a>
            {secondaryAddr && (
              <div className="mt-0.5 text-xs text-[#5E5952] break-words">{secondaryAddr}</div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            <a
              href={links.googleUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={onNavigate}
              className="inline-flex items-center gap-1 rounded-full border border-[#DDD7CE] bg-[#FAF8F5] px-2.5 py-1 text-[11px] font-medium text-[#181715] hover:border-[#C42026] hover:text-[#C42026] transition-colors"
            >
              <Navigation className="h-3 w-3 text-[#C42026]" />
              Google Maps
            </a>
            <a
              href={links.appleUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={onNavigate}
              className="inline-flex items-center gap-1 rounded-full border border-[#DDD7CE] bg-[#FAF8F5] px-2.5 py-1 text-[11px] font-medium text-[#181715] hover:border-[#C42026] hover:text-[#C42026] transition-colors"
            >
              Apple Maps
            </a>
            <a
              href={links.geoUrl}
              onClick={onNavigate}
              title={zh ? '调用手机自带导航应用 (Waze / 高德 / GPS)' : 'Open in device GPS app (Waze / Native Maps)'}
              className="inline-flex items-center gap-1 rounded-full border border-[#DDD7CE] bg-[#FAF8F5] px-2.5 py-1 text-[11px] font-medium text-[#5E5952] hover:border-[#181715] hover:text-[#181715] transition-colors"
            >
              {zh ? 'GPS 导航' : 'GPS App'}
            </a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[#5E5952]">
      <a
        href={links.primaryUrl}
        target="_blank"
        rel="noopener noreferrer"
        onClick={onNavigate}
        title={zh ? '点击打开地图导航' : 'Click to open in Maps / GPS'}
        className="inline-flex items-center gap-1 font-medium text-[#181715] hover:text-[#C42026] transition-colors"
      >
        <MapPin className="h-3.5 w-3.5 shrink-0 text-[#C42026]" />
        <span className="underline decoration-[#D4CCC0] underline-offset-2 hover:decoration-[#C42026]">
          {primaryLabel}
          {secondaryAddr ? ` · ${secondaryAddr}` : ''}
        </span>
      </a>
      <span className="inline-flex items-center gap-1 text-[10px] text-[#8A8379]">
        (
        <a
          href={links.googleUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={onNavigate}
          className="hover:text-[#C42026] hover:underline"
        >
          Google
        </a>
        <span>·</span>
        <a
          href={links.appleUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={onNavigate}
          className="hover:text-[#C42026] hover:underline"
        >
          Apple
        </a>
        <span>·</span>
        <a
          href={links.geoUrl}
          onClick={onNavigate}
          className="hover:text-[#C42026] hover:underline"
        >
          GPS
        </a>
        )
      </span>
    </div>
  );
}
