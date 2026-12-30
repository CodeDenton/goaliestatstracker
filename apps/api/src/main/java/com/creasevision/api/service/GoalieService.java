package com.creasevision.api.service;

import java.util.List;
import java.util.Map;
import java.util.Objects;

import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.creasevision.api.dto.GoalieDTO;
import com.creasevision.api.ingestion.NhlImportProperties;
import com.creasevision.api.model.Goalie;
import com.creasevision.api.repository.GoalieRepository;

import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
public class GoalieService {

    private final GoalieRepository goalieRepository;
    private final GsaxService gsaxService;
    private final ReboundControlService reboundControl;
    private final NhlImportProperties properties;

    /** Every goalie who has played this season. Cached until the next refresh (NhlIngestionService). */
    // sync: after the cache is cleared, one request rebuilds the list while the others wait for it.
    @Cacheable(cacheNames = "goalies", sync = true)
    @Transactional(readOnly = true)
    public List<GoalieDTO> getAllGoalies() {
        Map<Long, GsaxService.GoalieGsax> gsax = gsaxService.season(properties.getSeason());
        Map<Long, ReboundControlService.ReboundControl> rebounds = reboundControl.season(properties.getSeason());
        return goalieRepository.findAll()
                .stream()
                .filter(goalie -> hasPlayed(goalie, gsax))
                .map(goalie -> withSeason(GoalieDTO.fromEntity(goalie), gsax, rebounds))
                .toList(); // unmodifiable: every request shares this cached list
    }

    @Transactional(readOnly = true)
    public GoalieDTO getGoalieById(Long id) {
        return goalieRepository.findById(id)
                .map(goalie -> withSeason(GoalieDTO.fromEntity(goalie), gsaxService.season(properties.getSeason()),
                        reboundControl.season(properties.getSeason())))
                .orElseThrow(() -> new RuntimeException("Goalie not found with id: " + id));
    }

    // The game importer stores a bare id for every goalie a boxscore lists, backups who never played included.
    // Shots faced catch a goalie who has played but isn't in the NHL's season stats yet.
    private static boolean hasPlayed(Goalie goalie, Map<Long, GsaxService.GoalieGsax> gsax) {
        return Objects.requireNonNullElse(goalie.getGamesPlayed(), 0) > 0 || gsax.containsKey(goalie.getId());
    }

    private static GoalieDTO withSeason(GoalieDTO dto, Map<Long, GsaxService.GoalieGsax> gsax,
            Map<Long, ReboundControlService.ReboundControl> rebounds) {
        dto.setGsax(gsax.get(dto.getPlayer().getId()));
        dto.setReboundControl(rebounds.get(dto.getPlayer().getId()));
        return dto;
    }
}
