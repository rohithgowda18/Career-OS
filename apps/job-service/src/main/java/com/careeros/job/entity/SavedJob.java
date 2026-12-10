package com.careeros.job.entity;

import jakarta.persistence.*;
import lombok.Data;
import java.time.Instant;

@Data
@Entity
@Table(name = "saved_jobs")
public class SavedJob {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private Long userId;

    @Column(nullable = false)
    private String company;

    @Column(nullable = false)
    private String title;

    private String location = "Remote";
    private String jobType = "FULL_TIME";
    private String salaryRange;
    private String source = "MANUAL";
    private String applyUrl;
    private String tags;
    private String status = "SAVED";

    @Column(length = 4000)
    private String description;

    private Instant createdAt = Instant.now();
}
