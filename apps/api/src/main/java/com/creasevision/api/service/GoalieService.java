package com.creasevision.api.service;

import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.creasevision.api.dto.GoalieDTO;
import com.creasevision.api.ingestion.NhlImportProperties;
import com.creasevision.api.repository.GoalieRepository;

import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
public class GoalieService {

    private final GoalieRepository goalieRepository;
    private final GsaxService gsaxService;
    private final NhlImportProperties properties;

    @Transactional(readOnly = true)
    public List<GoalieDTO> getAllGoalies() {
        Map<Long, GsaxService.GoalieGsax> gsax = gsaxService.season(properties.getSeason());
        return goalieRepository.findAll()
                .stream()
                // The game importer also stores a bare id for every goalie a boxscore lists, including backups
                // who never played. List goalies with NHL season stats or with shots faced this season; the
                // second catches someone who has played but is not in the NHL's season stats yet.
                .filter(goalie -> (goalie.getGamesPlayed() != null && goalie.getGamesPlayed() > 0) || gsax.containsKey(goalie.getId()))
                .map(goalie -> withGsax(GoalieDTO.fromEntity(goalie), gsax))
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public GoalieDTO getGoalieById(Long id) {
        return goalieRepository.findById(id)
                .map(goalie -> withGsax(GoalieDTO.fromEntity(goalie), gsaxService.season(properties.getSeason())))
                .orElseThrow(() -> new RuntimeException("Goalie not found with id: " + id));
    }

    private static GoalieDTO withGsax(GoalieDTO dto, Map<Long, GsaxService.GoalieGsax> gsax) {
        dto.setGsax(gsax.get(dto.getPlayer().getId()));
        return dto;
    }
}
