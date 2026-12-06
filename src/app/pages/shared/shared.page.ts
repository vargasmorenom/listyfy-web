import { Component, OnInit, OnDestroy } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { Meta, Title } from '@angular/platform-browser';
import { Subject } from 'rxjs';
import { takeUntil, take } from 'rxjs/operators';
import { CommonModule } from '@angular/common';
import { SharedLinkService } from 'src/app/services/shared-link.service';
import { ViewPostService } from 'src/app/services/viewPost.service';
import { StorageService } from 'src/app/services/storage.service';
import { ShowcontentComponent } from 'src/app/shared/showcontent/showcontent.component';
import { environment } from 'src/environments/environment';
import { PopupService } from 'src/app/services/popup.service';
import { CarouselViewerComponent } from 'src/app/shared/carousel-viewer/carousel-viewer.component';
import { addIcons } from 'ionicons';
import { playCircleOutline } from 'ionicons/icons';
import { TranslatePipe } from '@ngx-translate/core';
import {
  IonContent, IonCard, IonCardHeader, IonCardTitle,
  IonCardContent, IonImg, IonChip, IonSpinner, IonButton, IonIcon,
} from '@ionic/angular/standalone';

@Component({
  selector: 'app-shared',
  templateUrl: './shared.page.html',
  styleUrls: ['./shared.page.scss'],
  standalone: true,
  imports: [
    CommonModule, IonContent, IonCard, IonCardHeader, IonCardTitle,
    IonCardContent, IonImg, IonChip, IonSpinner, IonButton, IonIcon,
    ShowcontentComponent, TranslatePipe,
  ],
})
export class SharedPage implements OnInit, OnDestroy {
  data: any = null;
  loading = true;
  error = false;
  urlfiles = environment.servicio[0].urlfiles;
  private destroy$ = new Subject<void>();
  private viewTracked = false;

  constructor(
    private route: ActivatedRoute,
    private sharedLinkService: SharedLinkService,
    private viewPostService: ViewPostService,
    private storage: StorageService,
    private meta: Meta,
    private titleService: Title,
    public popUp: PopupService,
  ) {
    addIcons({ playCircleOutline });
  }

  async abrirCarrusel() {
    if (!(this.data?.content?.length > 0)) return;
    const result = await CarouselViewerComponent.open(this.popUp, {
      content: this.data.content,
      typePost: this.data.typePost,
      idpost: this.data._id,
    });
    if (result?.cancelled) console.warn('Modal no se abrió porque ya existía uno');
  }

  ngOnInit() {
    const token = this.route.snapshot.paramMap.get('token');
    if (!token) { this.error = true; this.loading = false; return; }

    this.sharedLinkService.getSharedContent(token)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (post) => {
          this.data = post;
          this.loading = false;
          this.setOgTags(post);
          this.trackSharedView(post._id);
        },
        error: () => {
          this.error = true;
          this.loading = false;
        },
      });
  }

  /**
   * Envía el "visto" al backend para incrementar el contador de visitas
   * del post compartido. Se ejecuta una sola vez por carga de página.
   */
  private trackSharedView(postId: string): void {
    if (this.viewTracked || !postId) return;
    this.viewTracked = true;

    const user = this.storage.get('usuario');
    const userId = user?.id ?? null;

    this.viewPostService.sddView(userId, postId).pipe(take(1)).subscribe({
      next: (res: any) => {
        // Visto registrado correctamente
      },
      error: () => {
        // Fallo silencioso: no bloquea la experiencia del visitante
      },
    });
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
    this.titleService.setTitle('mylistys');
  }

  resolveImg(path: string): string {
    if (!path) return environment.servicio[0].defaultAvatar;
    if (path.startsWith('http')) return path;
    return this.urlfiles + path;
  }

  private setOgTags(post: any): void {
    const appUrl   = environment.servicio[0].appUrl;
    const raw      = post.imagen?.large ?? post.imagen?.medium;
    const imageUrl = raw
      ? (raw.startsWith('http') ? raw : this.urlfiles + raw)
      : `${appUrl}/assets/logo/logoMyllistys.png`;
    const description = post.description?.trim() || post.typePostName || 'mylistys';

    this.titleService.setTitle(`${post.name} | mylistys`);
    [
      { property: 'og:title',       content: post.name },
      { property: 'og:description', content: description },
      { property: 'og:image',       content: imageUrl },
      { property: 'og:url',         content: window.location.href },
      { property: 'og:type',        content: 'article' },
    ].forEach(t => this.meta.updateTag(t));
    [
      { name: 'twitter:card',        content: 'summary_large_image' },
      { name: 'twitter:title',       content: post.name },
      { name: 'twitter:description', content: description },
      { name: 'twitter:image',       content: imageUrl },
    ].forEach(t => this.meta.updateTag(t));
  }
}
