package com.eventtracker.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class ActivitySyncResponse {
    private boolean hasActivityToday;
    private int githubEventsToday;
    private String latestRepo;
    private int leetcodeSolvedToday;
    private List<String> completedTaskTitles;
    private String message;
}

