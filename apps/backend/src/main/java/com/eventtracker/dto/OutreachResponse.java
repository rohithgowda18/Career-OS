package com.eventtracker.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class OutreachResponse {
    private String companyName;
    private String role;
    private String linkedinInmail;
    private String coldEmailSubject;
    private String coldEmailBody;
    private String alumniReferralMessage;
    private List<String> personalizationTips;
}

