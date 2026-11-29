import {ChangeDetectionStrategy, Component, computed, input} from '@angular/core';
import {Commande, STATUT_LABELS} from './demo-data';

interface Article {
  libelle: string;
  quantite: number;
  prix: number;
  total: number;
}

interface Etape {
  libelle: string;
  quand: string;
  fait: boolean;
}

const ARTICLES = ['Palette de cartons renforcés', 'Film étirable 23 µ', 'Étiquettes d’expédition', 'Ruban adhésif armé', 'Cornières de protection'];
const JOUR = 86_400_000;

/**
 * Fiche d'une commande : le détail que la démo montre sous une ligne ou dans le panneau latéral.
 *
 * Elle n'emploie que les jetons du thème de la table (`--ngt-*`), dont elle hérite parce qu'elle est rendue dans la
 * table : un réglage de couleur, de rayon ou de police s'y voit aussitôt.
 */
@Component({
  selector: 'app-commande-fiche',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    `
    :host {
      display: block;
      container: fiche / inline-size;
    }

    .fiche {
      display: grid;
      gap: 20px;
      color: var(--ngt-text, #14212b);
      font-size: 0.875rem;
    }

    /* Sous la ligne, la fiche occupe toute la largeur de la table : marges, largeur de lecture et cadre. Dans le
       panneau, c'est le panneau qui donne les marges. */
    .fiche--encadree {
      max-width: 920px;
      margin: 16px 24px 20px 56px;
      padding: 22px 24px;
      border: 1px solid var(--ngt-border, rgba(20, 33, 43, 0.09));
      border-radius: var(--ngt-radius-card, 10px);
      background: var(--ngt-surface, #ffffff);
    }

    @container fiche (max-width: 640px) {
      .fiche--encadree {
        margin: 12px;
        padding: 16px;
      }
    }

    /* ---------------------------------------------------------------- en-tête */
    .tete {
      display: flex;
      align-items: center;
      gap: 12px;
    }

    .avatar {
      display: inline-flex;
      flex: 0 0 auto;
      align-items: center;
      justify-content: center;
      width: 46px;
      height: 46px;
      border-radius: 50%;
      /* Accent plein et texte prévu pour lui : le contraste tient quel que soit le thème. */
      background: var(--ngt-primary, #2f6fa8);
      color: var(--ngt-on-primary, #ffffff);
      font-weight: 700;
    }

    .titre {
      margin: 0;
      font-size: 1.0625rem;
      font-weight: 700;
      letter-spacing: -0.01em;
    }

    .sous-titre {
      margin: 2px 0 0;
      color: var(--ngt-text-muted, #4f6573);
    }

    .statut {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      margin-inline-start: auto;
      padding: 4px 10px;
      border: 1px solid currentColor;
      border-radius: 999px;
      color: var(--ngt-text-muted, #4f6573);
      font-size: 0.75rem;
      font-weight: 600;
      white-space: nowrap;
    }

    .statut::before {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: currentColor;
      content: '';
    }

    .statut[data-statut='EXPEDIEE'] {
      color: var(--ngt-success, #1f7a4d);
    }

    .statut[data-statut='ANNULEE'] {
      color: var(--ngt-danger, #b3261e);
    }

    .statut[data-statut='VALIDEE'] {
      color: var(--ngt-primary, #2f6fa8);
    }

    /* ---------------------------------------------------------------- chiffres */
    .chiffres {
      display: grid;
      /* Deux par deux dans un panneau, les quatre sur une ligne quand la place le permet : jamais de case vide. */
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 1px;
      margin: 0;
      overflow: hidden;
      border: 1px solid var(--ngt-border, rgba(20, 33, 43, 0.09));
      border-radius: var(--ngt-radius-card, 10px);
      background: var(--ngt-border, rgba(20, 33, 43, 0.09));
    }

    @container fiche (min-width: 560px) {
      .chiffres {
        grid-template-columns: repeat(4, minmax(0, 1fr));
      }
    }

    .chiffre {
      padding: 12px 14px;
      background: var(--ngt-surface, #ffffff);
    }

    .chiffre dt {
      color: var(--ngt-text-muted, #4f6573);
      font-size: 0.75rem;
    }

    .chiffre dd {
      margin: 4px 0 0;
      font-size: 1.0625rem;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
    }

    .chiffre dd.urgent {
      color: var(--ngt-warning, #a05a00);
    }

    /* ---------------------------------------------------------------- sections */
    h4 {
      margin: 0 0 10px;
      color: var(--ngt-text-muted, #4f6573);
      font-size: 0.6875rem;
      font-weight: 700;
      letter-spacing: 0.06em;
      text-transform: uppercase;
    }

    .texte {
      margin: 0;
      line-height: 1.55;
    }

    /* Suivi : trois étapes reliées par un trait, plein jusqu'à la dernière étape faite. */
    .etapes {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      margin: 0;
      padding: 0;
      list-style: none;
    }

    .etape {
      position: relative;
      display: grid;
      gap: 2px;
      padding-top: 20px;
      font-weight: 600;
    }

    .etape::before {
      position: absolute;
      top: 5px;
      inset-inline: 0;
      height: 2px;
      background: var(--ngt-border-strong, rgba(20, 33, 43, 0.2));
      content: '';
    }

    .etape::after {
      position: absolute;
      top: 0;
      inset-inline-start: 0;
      box-sizing: border-box;
      width: 12px;
      height: 12px;
      border: 2px solid var(--ngt-border-strong, rgba(20, 33, 43, 0.3));
      border-radius: 50%;
      background: var(--ngt-surface, #ffffff);
      content: '';
    }

    .etape[data-fait='true']::before,
    .etape[data-fait='true']::after {
      border-color: var(--ngt-primary, #2f6fa8);
      background: var(--ngt-primary, #2f6fa8);
    }

    .etape:last-child::before {
      inset-inline-end: 50%;
    }

    .etape time {
      color: var(--ngt-text-muted, #4f6573);
      font-size: 0.75rem;
      font-weight: 400;
    }

    /* Articles : une petite table sans cadre, les nombres à droite. */
    .articles {
      width: 100%;
      border-collapse: collapse;
    }

    .articles th,
    .articles td {
      padding: 7px 0;
      border-bottom: 1px solid var(--ngt-border, rgba(20, 33, 43, 0.09));
      text-align: start;
    }

    .articles th {
      color: var(--ngt-text-muted, #4f6573);
      font-size: 0.75rem;
      font-weight: 600;
    }

    .articles .nombre {
      padding-inline-start: 12px;
      text-align: end;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }

    .articles tfoot td {
      border-bottom: 0;
      font-weight: 700;
    }

    /* Activité : six barres, le mois dessous. */
    .barres {
      display: grid;
      grid-template-columns: repeat(6, 1fr);
      gap: 8px;
      align-items: end;
      height: 84px;
    }

    .barre {
      display: grid;
      grid-template-rows: 1fr auto;
      gap: 6px;
      height: 100%;
      color: var(--ngt-text-muted, #4f6573);
      font-size: 0.6875rem;
      text-align: center;
    }

    .barre span {
      align-self: end;
      min-height: 3px;
      border-radius: 4px 4px 0 0;
      background: var(--ngt-primary-soft, rgba(47, 111, 168, 0.22));
    }

    .barre:last-child span {
      background: var(--ngt-primary, #2f6fa8);
    }

    /* ---------------------------------------------------------------- actions */
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      padding-top: 16px;
      border-top: 1px solid var(--ngt-border, rgba(20, 33, 43, 0.09));
    }

    .actions button {
      min-height: 34px;
      padding: 4px 14px;
      border: 1px solid var(--ngt-control-border, rgba(20, 33, 43, 0.3));
      border-radius: var(--ngt-radius-button, 6px);
      background: var(--ngt-surface, #ffffff);
      color: var(--ngt-text, #14212b);
      font: inherit;
      font-weight: 600;
      cursor: pointer;
    }

    .actions button:hover {
      background: var(--ngt-hover-surface, rgba(20, 33, 43, 0.06));
    }

    .actions button:focus-visible {
      outline: 2px solid var(--ngt-primary, #2f6fa8);
      outline-offset: 2px;
    }

    .actions button.principal {
      border-color: var(--ngt-primary, #2f6fa8);
      background: var(--ngt-primary, #2f6fa8);
      color: var(--ngt-on-primary, #ffffff);
    }
    `,
  ],
  template: `
    @let c = commande();
    <article [class.fiche--encadree]="encadree()" class="fiche">
      <header class="tete">
        <span aria-hidden="true" class="avatar">{{ initiales() }}</span>
        <div>
          <h3 class="titre">{{ c.reference }}</h3>
          <p class="sous-titre">{{ c.client }}</p>
        </div>
        <span [attr.data-statut]="c.statut" class="statut">{{ statut() }}</span>
      </header>

      <dl class="chiffres">
        <div class="chiffre"><dt>Montant HT</dt><dd>{{ euros(c.montant) }}</dd></div>
        <div class="chiffre"><dt>Montant TTC</dt><dd>{{ euros(c.montant * 1.2) }}</dd></div>
        <div class="chiffre"><dt>Commandée le</dt><dd>{{ jour(0) }}</dd></div>
        <div class="chiffre"><dt>Priorité</dt><dd [class.urgent]="c.urgent">{{ c.urgent ? 'Urgente' : 'Normale' }}</dd></div>
      </dl>

      <section>
        <h4>Suivi</h4>
        <ol class="etapes">
          @for (etape of etapes(); track etape.libelle) {
            <li [attr.data-fait]="etape.fait" class="etape">{{ etape.libelle }}<time>{{ etape.quand }}</time></li>
          }
        </ol>
      </section>

      <section>
        <h4>Articles</h4>
        <table class="articles">
          <thead>
            <tr><th scope="col">Article</th><th class="nombre" scope="col">Qté</th><th class="nombre" scope="col">Prix</th><th class="nombre" scope="col">Total</th></tr>
          </thead>
          <tbody>
            @for (article of articles(); track article.libelle) {
              <tr>
                <td>{{ article.libelle }}</td>
                <td class="nombre">{{ article.quantite }}</td>
                <td class="nombre">{{ euros(article.prix) }}</td>
                <td class="nombre">{{ euros(article.total) }}</td>
              </tr>
            }
          </tbody>
          <tfoot>
            <tr><td colspan="3">Total HT</td><td class="nombre">{{ euros(c.montant) }}</td></tr>
          </tfoot>
        </table>
      </section>

      <section>
        <h4>Activité du client, six derniers mois</h4>
        <div [attr.aria-label]="'Activité par mois : ' + (c.tendance ?? []).join(', ')" class="barres" role="img">
          @for (barre of barres(); track barre.mois) {
            <div class="barre"><span [style.height.%]="barre.hauteur"></span>{{ barre.mois }}</div>
          }
        </div>
      </section>

      <section>
        <h4>Note</h4>
        <p class="texte">{{ c.description }}</p>
      </section>

      <footer class="actions">
        <button class="principal" type="button">Ouvrir la commande</button>
        <button type="button">Télécharger le bon</button>
        <button type="button">Contacter le client</button>
      </footer>
    </article>
  `,
})
export class CommandeFicheComponent {
  readonly commande = input.required<Commande>();
  /** Fiche avec cadre et marges : pour le détail sous la ligne. Sans, pour le panneau, qui donne déjà les marges. */
  readonly encadree = input(false);

  private readonly monnaie = new Intl.NumberFormat('fr-FR', {style: 'currency', currency: 'EUR'});
  private readonly dateLongue = new Intl.DateTimeFormat('fr-FR', {day: 'numeric', month: 'long', year: 'numeric'});
  private readonly moisCourt = new Intl.DateTimeFormat('fr-FR', {month: 'short'});
  private readonly debut = computed(() => new Date(this.commande().dateCommande).getTime());

  protected readonly initiales = computed(() =>
    this.commande()
      .client.split(/\s+/)
      .filter((mot) => /^\p{L}/u.test(mot))
      .slice(0, 2)
      .map((mot) => mot[0].toUpperCase())
      .join(''),
  );

  protected readonly statut = computed(() => STATUT_LABELS[this.commande().statut]);

  protected euros(montant: number): string {
    return this.monnaie.format(montant);
  }

  /** Date de la commande décalée de `jours`. */
  protected jour(jours: number): string {
    return this.dateLongue.format(new Date(this.debut() + jours * JOUR));
  }

  /** Étapes du suivi, déduites du statut. */
  protected readonly etapes = computed<Etape[]>(() => {
    const statut = this.commande().statut;
    const rang = {BROUILLON: 0, VALIDEE: 1, EXPEDIEE: 2, ANNULEE: 1}[statut];
    return [
      {libelle: 'Saisie', quand: this.jour(0), fait: true},
      {libelle: statut === 'ANNULEE' ? 'Annulation' : 'Validation', quand: this.jour(1), fait: rang >= 1},
      {libelle: 'Expédition', quand: this.jour(4), fait: rang >= 2},
    ];
  });

  /** Trois lignes d'articles dont la somme fait le montant de la commande. */
  protected readonly articles = computed<Article[]>(() => {
    const {id, montant} = this.commande();
    const graine = Number(id) || id.length;
    const parts = [0.5, 0.3, 0.2];
    const totaux = parts.map((part) => Math.round(montant * part * 100) / 100);
    totaux[2] = Math.round((montant - totaux[0] - totaux[1]) * 100) / 100; // les centimes d'arrondi vont à la dernière ligne
    return totaux.map((total, index) => {
      const quantite = 1 + ((graine * (index + 3)) % 9);
      return {libelle: ARTICLES[(graine + index * 2) % ARTICLES.length], quantite, prix: Math.round((total / quantite) * 100) / 100, total};
    });
  });

  /** Barres de l'activité : hauteur en pourcentage de la plus haute, et le mois. */
  protected readonly barres = computed(() => {
    const valeurs = this.commande().tendance ?? [];
    const max = Math.max(1, ...valeurs);
    const fin = new Date(this.debut());
    return valeurs.map((valeur, index) => {
      const mois = new Date(fin.getFullYear(), fin.getMonth() - (valeurs.length - 1 - index), 1);
      return {mois: this.moisCourt.format(mois), hauteur: Math.round((valeur / max) * 100)};
    });
  });
}
