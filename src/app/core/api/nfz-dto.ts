/**
 * DTOs of the NFZ "Terminy Leczenia" API v1.4 (app-itl-api-pcus),
 * hand-written from swagger v1.4 and real responses. Field names keep the API's dashes.
 */

export type YesNo = 'Y' | 'N' | '' | null;

export interface NfzMeta {
  count?: number;
  page?: number;
  limit?: number;
  'date-published'?: string;
}

export interface NfzLinks {
  first?: string | null;
  prev?: string | null;
  self?: string | null;
  next?: string | null;
  last?: string | null;
}

export interface QueueStatisticsDto {
  'provider-data': {
    awaiting: number | null;
    removed: number | null;
    'average-period': number | null;
    update: string | null;
  } | null;
  'computed-data': unknown;
}

export interface QueueDatesDto {
  applicable: boolean;
  pcus: string | null;
  'date-situation-as-at': string | null;
}

export interface QueueAttributesDto {
  case: number;
  benefit: string;
  anesthesia?: YesNo;
  'many-places'?: YesNo;
  provider: string;
  'provider-code'?: string;
  place: string;
  address: string;
  locality: string;
  county?: string;
  phone?: string | null;
  'information-phone'?: string | null;
  'registration-phone'?: string | null;
  'additional-phone'?: string | null;
  email?: string | null;
  website?: string | null;
  'benefits-for-children'?: YesNo;
  'age-range'?: string | null;
  toilet?: YesNo;
  ramp?: YesNo;
  'car-park'?: YesNo;
  elevator?: YesNo;
  'type-building'?: number | null;
  ac?: YesNo;
  'automatic-door'?: YesNo;
  'public-transport-lines'?: string | null;
  wheelchairs?: YesNo;
  corridors?: YesNo;
  latitude?: number | null;
  longitude?: number | null;
  statistics?: QueueStatisticsDto | null;
  dates?: QueueDatesDto | null;
  /** "Y" when the place takes bookings through Centralna e-Rejestracja (CeR). */
  'queue-in-cer'?: YesNo;
}

export interface QueueDto {
  type: 'queue' | 'many-places-queue';
  id: string;
  attributes: QueueAttributesDto;
}

export interface QueuesResponseDto {
  meta: NfzMeta;
  links: NfzLinks;
  data: QueueDto[];
}

export interface QueueResponseDto {
  meta: NfzMeta;
  data: QueueDto;
}

export interface ManyPlacesResponseDto {
  data: {
    type: 'many-places';
    attributes: {
      benefit: string;
      provider: string;
      places: (Omit<QueueDto, 'attributes'> & { attributes: Partial<QueueAttributesDto> })[];
    };
  };
}

export interface NameDictionaryDto {
  meta: NfzMeta;
  links: NfzLinks;
  data: { name: string; province?: string; county?: string }[];
}

export interface VersionDto {
  'api-version': { major: number; minor: number; patch: number; 'date-mod': string; deprecated: boolean };
}

export interface NfzErrorDto {
  errors: { 'error-reason'?: string; 'error-code'?: number }[];
}
