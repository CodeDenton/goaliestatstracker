package com.creasevision.api.model;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Objects;
import java.util.stream.Collectors;
import java.util.stream.Stream;

import org.hibernate.annotations.BatchSize;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.OneToMany;
import jakarta.persistence.Table;
import lombok.Data;

@Data
@Entity
@Table(name = "goalies")
public class Goalie {

    @Id
    private Long id;

    private String firstName;
    private String lastName;
    private String headshot;
    private Integer sweaterNumber;
    private String teamAbbrev;
    private String teamName;
    private String teamLogoLight;
    private String teamLogoDark;

    private Integer heightCm;
    private Integer weightKg;
    private String catches;
    private LocalDate birthDate;
    private String birthCity;
    private String birthStateProvince;
    private String birthCountry;
    private String nationality;
    private String positionCode;
    private OffsetDateTime profileUpdatedAt;

    private Integer wins;
    private Integer losses;
    private Integer overtimeLosses;
    private Integer gamesPlayed;
    private Double goalsAgainstAvg;
    private Double savePctg;

    // Listing every goalie touches both collections for each one. Batching loads them for up to 100 goalies
    // per query instead of one query per goalie, which cost seconds at Supabase's round-trip time.
    @BatchSize(size = 100)
    @OneToMany(mappedBy = "goalie", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<ShotLocationSummary> shotLocationSummary;

    @BatchSize(size = 100)
    @OneToMany(mappedBy = "goalie", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<ShotLocationDetail> shotLocationDetails;

    /** "First Last", or null when neither name is known. */
    public String displayName() {
        String name = Stream.of(firstName, lastName).filter(Objects::nonNull).collect(Collectors.joining(" "));
        return name.isBlank() ? null : name;
    }
}
