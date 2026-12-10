package com.careeros.coding.entity;

import jakarta.persistence.*;
import lombok.Data;
import java.time.Instant;

@Data
@Entity
@Table(name = "coding_submissions")
public class CodingSubmission {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private Long userId;

    @Column(nullable = false)
    private String problemTitle;

    private String problemUrl;
    private String platform = "LEETCODE";
    private String difficulty = "MEDIUM";
    private String topic = "Arrays";
    private String status = "SOLVED";

    @Column(length = 2000)
    private String notes;

    private Instant solvedAt = Instant.now();
}
