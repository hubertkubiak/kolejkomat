import { AfterViewInit, Component, ElementRef, OnDestroy, effect, input, output, viewChild } from '@angular/core';
import { IonFab, IonFabButton, IonIcon } from '@ionic/angular';
import type * as Leaflet from 'leaflet';
import { QueueResult } from '../../core/domain/models';
import { LatLng } from '../../core/geo/geo';
import { prefersReducedMotion } from '../../core/platform/motion';
import { plural } from '../../core/util/format';
import { waitLevel } from '../../core/util/pcus';

type L = typeof Leaflet;
/** leaflet.markercluster 2 exports a class; its bundled types target Leaflet 2, so it is typed loosely here. */
type ClusterGroupCtor = new (options: object) => Leaflet.LayerGroup;

/**
 * Leaflet + OpenStreetMap tiles (attribution required). Pins are coloured by wait
 * and show the number of days; clusters when zoomed out. Leaflet is lazy-loaded.
 */
@Component({
  selector: 'k-results-map',
  imports: [IonFab, IonFabButton, IonIcon],
  template: `
    <div #map class="map" role="application" aria-label="Mapa placówek. Pinezki pokazują liczbę dni oczekiwania."></div>
    @if (center() && showMe()) {
      <ion-fab vertical="bottom" horizontal="end" slot="fixed">
        <ion-fab-button size="small" color="light" (click)="locate()" aria-label="Moja lokalizacja">
          <ion-icon name="locate-outline" />
        </ion-fab-button>
      </ion-fab>
    }
  `,
  styles: `
    :host { display: block; position: relative; height: 100%; min-height: 320px; }
    .map { position: absolute; inset: 0; border-radius: inherit; }
    ion-fab { position: absolute; bottom: 16px; right: 12px; z-index: 500; }
  `,
})
export class ResultsMapComponent implements AfterViewInit, OnDestroy {
  readonly results = input.required<QueueResult[]>();
  readonly center = input<LatLng | null>(null);
  /** Fit to markers (results map) or stay on the given center (mini map). */
  readonly interactive = input(true);
  readonly zoom = input(11);
  /** Show the user's position marker at `center`. */
  readonly showMe = input(true);
  readonly pinSelect = output<QueueResult>();

  private readonly el = viewChild.required<ElementRef<HTMLDivElement>>('map');
  private L: L | null = null;
  private ClusterGroup: ClusterGroupCtor | null = null;
  private readonly reducedMotion = prefersReducedMotion();
  private map: Leaflet.Map | null = null;
  private layer: Leaflet.LayerGroup | null = null;
  private meMarker: Leaflet.Marker | null = null;
  private fitted = false;
  private resizeObs: ResizeObserver | null = null;

  constructor() {
    effect(() => {
      const results = this.results();
      const center = this.center();
      if (this.map) this.render(results, center);
    });
  }

  async ngAfterViewInit(): Promise<void> {
    const leaflet = await import('leaflet');
    const L = ((leaflet as unknown as { default?: L }).default ?? leaflet) as L;
    const cluster = (await import('leaflet.markercluster')) as unknown as { MarkerClusterGroup?: ClusterGroupCtor };
    this.ClusterGroup = cluster.MarkerClusterGroup ?? null;
    this.L = L;
    const c = this.center() ?? { lat: 52.07, lng: 19.48 };
    this.map = L.map(this.el().nativeElement, {
      zoomControl: this.interactive(),
      dragging: true,
      scrollWheelZoom: this.interactive(),
      attributionControl: true,
      zoomAnimation: !this.reducedMotion,
      fadeAnimation: !this.reducedMotion,
      markerZoomAnimation: !this.reducedMotion,
    }).setView([c.lat, c.lng], this.center() ? this.zoom() : 6);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(this.map);
    this.render(this.results(), this.center());
    this.resizeObs = new ResizeObserver(() => this.map?.invalidateSize());
    this.resizeObs.observe(this.el().nativeElement);
    setTimeout(() => this.map?.invalidateSize(), 250);
  }

  private render(results: QueueResult[], center: LatLng | null): void {
    const L = this.L;
    const map = this.map;
    if (!L || !map) return;
    this.layer?.remove();
    const ClusterGroup = this.ClusterGroup;
    const group: Leaflet.LayerGroup = ClusterGroup
      ? new ClusterGroup({
          showCoverageOnHover: false,
          animate: !this.reducedMotion,
          maxClusterRadius: 48,
          clusterLabel: (cluster: { getChildCount(): number }) => {
            const n = cluster.getChildCount();
            return `${n} ${plural(n, 'placówka', 'placówki', 'placówek')} – przybliż mapę, aby zobaczyć`;
          },
          iconCreateFunction: (cluster: { getChildCount(): number }) => {
            const n = cluster.getChildCount();
            const size = n < 10 ? 38 : n < 50 ? 46 : 54;
            return L.divIcon({ html: `<div class="k-cluster" style="width:${size}px;height:${size}px">${n}</div>`, className: '', iconSize: [size, size] });
          },
        })
      : L.layerGroup();

    const withCoords = results.filter((r) => r.coords);
    for (const r of withCoords) {
      const level = waitLevel(r.wait.days);
      const text = r.wait.days !== null ? String(r.wait.days) : '?';
      const icon = L.divIcon({
        className: '',
        html: `<div class="k-pin ${level}" aria-hidden="true">${text}</div>`,
        iconSize: [44, 30],
        iconAnchor: [22, 15],
      });
      const m = L.marker([r.coords!.lat, r.coords!.lng], {
        icon,
        keyboard: true,
        title: `${r.providerLabel}: ${r.wait.days !== null ? 'ok. ' + r.wait.label : r.wait.label}`,
        alt: r.providerLabel,
      });
      m.on('click', () => this.pinSelect.emit(r));
      group.addLayer(m);
    }
    group.addTo(map);
    this.layer = group;

    this.meMarker?.remove();
    if (center && this.showMe()) {
      this.meMarker = L.marker([center.lat, center.lng], {
        icon: L.divIcon({ className: '', html: '<div class="k-me" aria-hidden="true"></div>', iconSize: [18, 18], iconAnchor: [9, 9] }),
        interactive: false,
        keyboard: false,
      }).addTo(map);
    }

    if (this.interactive() && !this.fitted && withCoords.length) {
      const pts = withCoords.map((r) => [r.coords!.lat, r.coords!.lng] as [number, number]);
      if (center) pts.push([center.lat, center.lng]);
      map.fitBounds(L.latLngBounds(pts), { padding: [40, 40], maxZoom: 13 });
      this.fitted = withCoords.length > 3;
    } else if (!this.interactive() && withCoords[0]) {
      map.setView([withCoords[0].coords!.lat, withCoords[0].coords!.lng], this.zoom());
    }
  }

  locate(): void {
    const c = this.center();
    if (c) this.map?.setView([c.lat, c.lng], 12, { animate: !this.reducedMotion });
  }

  ngOnDestroy(): void {
    this.resizeObs?.disconnect();
    this.map?.remove();
    this.map = null;
  }
}
