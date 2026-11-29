package com.example.commandes;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.LocalDate;

@Entity
// Index sur les colonnes filtrées, triées et regroupées. Chaque colonne de regroupement est suivie de l'identifiant :
// les lignes d'un groupe sortent alors de l'index déjà dans l'ordre de la table, et une page au milieu d'un grand
// groupe se lit sans trier le groupe entier.
@Table(indexes = {
    @Index(columnList = "statut, id"),
    @Index(columnList = "client, id"),
    @Index(columnList = "montant"),
    @Index(columnList = "date_commande, id"),
    // Regroupement sur plusieurs niveaux : un index dans l'ordre des niveaux les plus courants (statut, client, date).
    @Index(columnList = "statut, client, date_commande, id"),
})
public class Commande {

  @Id
  @GeneratedValue
  private Long id;
  private String reference;
  private String client;
  @Enumerated(EnumType.STRING)
  private CommandeStatut statut;
  private BigDecimal montant;
  private LocalDate dateCommande;
  private boolean urgent;
  private String description;

  protected Commande() {
  }

  public Commande(String reference, String client, CommandeStatut statut, BigDecimal montant,
                  LocalDate dateCommande, boolean urgent, String description) {
    this.reference = reference;
    this.client = client;
    this.statut = statut;
    this.montant = montant;
    this.dateCommande = dateCommande;
    this.urgent = urgent;
    this.description = description;
  }

  public Long getId() { return id; }
  public String getReference() { return reference; }
  public String getClient() { return client; }
  public CommandeStatut getStatut() { return statut; }
  public BigDecimal getMontant() { return montant; }
  public LocalDate getDateCommande() { return dateCommande; }
  public boolean isUrgent() { return urgent; }
  public String getDescription() { return description; }

  public void setClient(String client) { this.client = client; }
  public void setStatut(CommandeStatut statut) { this.statut = statut; }
  public void setMontant(BigDecimal montant) { this.montant = montant; }
}
