# Reusable analysis template for the r26 three-arm study.
# RQ1 B-C primary; RQ2 C-A configuration workflow; RQ3 B-A package.
# RQ4 is descriptive/associational, not identified causal mediation.
# This is not a 2x2 design: do not claim an interaction or synergy.
# No homologous regulation baseline: do not compute behavior gain/retention.
# Requires R and jsonlite. No inference runs without an approved plan identifier.
# Usage: Rscript analysis-template.R three-arm-analysis.json results --approved-plan=REGISTRATION_ID
# Default without --approved-plan: produces only sample-flow and missingness files.
# No data, estimates or significance values are fabricated by this template.
args <- commandArgs(trailingOnly = TRUE)
if (length(args) < 2L) stop('Provide the admin three-arm analysis JSON and an output directory.')
if (!requireNamespace('jsonlite', quietly = TRUE)) stop('Install the R package jsonlite before using this template.')
pkg <- jsonlite::fromJSON(args[[1]], simplifyDataFrame = TRUE)
if (!identical(pkg$schemaVersion, 'three-arm-analysis-r26')) stop('Unsupported export schema.')
if (!identical(pkg$mode, 'formal') || !identical(pkg$primaryOutcome, 'behavior_12')) stop('Use formal records from the protocol with behavior_12 as primary outcome.')
d <- pkg$participants
if (!is.data.frame(d) || !nrow(d)) stop('No formal participants in the selected protocol.')
if (anyDuplicated(d$runId)) stop('Duplicate participant/run rows require review.')
if (any(d$mode != 'formal') || length(unique(d$protocolFingerprint)) != 1L) stop('Do not combine preview data or distinct protocols.')
if (any(!d$arm %in% c('A','B','C'))) stop('Unknown allocated arm.')
output <- args[[2]];dir.create(output, recursive = TRUE, showWarnings = FALSE)
# The r26 formal flow does not collect day-0 open configuration scenarios.
# Historical/pilot scores are structurally NA here, not formal missingness;
# never merge them with the delayed scenario outcome or call them its baseline.
# Independent rating UI hides groups/other scores, but password-free management
# does not provide rater permission isolation: arrange real independent blinding.
required_checks <- c('mc_configuration_permission','mc_linked_review')
if (!all(required_checks %in% unique(pkg$surveyRows$itemId))) stop('This template requires the r26 questionnaire definitions; do not pool old protocols.')
if (any(c('scenario_timing','scenario_initiative') %in% pkg$surveyRows$itemId)) stop('Formal r26 export unexpectedly contains pilot-only scenarios.')
if (!all(c('sameDayTimingState','sameDayInitiativeState') %in% names(d)) ||
    any(d$sameDayTimingState != 'structurally_not_applicable') ||
    any(d$sameDayInitiativeState != 'structurally_not_applicable')) stop('Verify day-0 scenarios are structurally not applicable in this r26 export.')
fields <- c('behaviorScore','scenarioScore','preScore','postScore','preObjectiveScore','postObjectiveScore','retentionScore','transferScore','autonomy','competence','baselineEfficacy','finalEfficacy')
if (!all(fields %in% names(d))) stop('The export lacks required measurement fields.')
nullable_numeric <- function(x) {
  # jsonlite may preserve a mixed numeric/null column as a list.
  if (!is.list(x)) return(as.numeric(x))
  vapply(x,function(value) {
    if (is.null(value) || !length(value)) return(NA_real_)
    if (length(value)!=1L || is.list(value)) stop('Expected a scalar measurement value.')
    as.numeric(value)
  },numeric(1))
}
for (f in fields) d[[f]] <- nullable_numeric(d[[f]])
bounds <- list(behaviorScore=c(0,12),scenarioScore=c(0,12),preScore=c(0,32),postScore=c(0,32),retentionScore=c(0,8),transferScore=c(0,6))
for (f in names(bounds)) if (any(d[[f]] < bounds[[f]][1] | d[[f]] > bounds[[f]][2], na.rm=TRUE)) stop(paste('Score out of bounds:', f))
if (any(!is.na(d$behaviorScore) & d$ratingStatus != 'human_frozen')) stop('Primary score is not a frozen human score.')
missing <- do.call(rbind, lapply(c('A','B','C'), function(a) do.call(rbind, lapply(fields, function(f) {
  x<-d[d$arm==a,f];ok<-!is.na(x)
  data.frame(arm=a,measure=f,assigned=length(x),observed=sum(ok),missing=sum(!ok),mean=if(any(ok))mean(x[ok])else NA_real_,sd=if(sum(ok)>1)sd(x[ok])else NA_real_)
}))))
write.csv(missing,file.path(output,'descriptive-and-missingness.csv'),row.names=FALSE,na='')
disposition <- d[,intersect(c('runId','arm','regulationStatus','ratingStatus','outsidePracticeStatus','qualityFlags'),names(d)),drop=FALSE]
# Preserve the exported flags without trying to write list cells into CSV.
if ('qualityFlags' %in% names(disposition)) disposition$qualityFlags <- vapply(as.list(disposition$qualityFlags),function(x)paste(unlist(x),collapse=' | '),character(1))
write.csv(disposition,file.path(output,'participant-disposition.csv'),row.names=FALSE,na='')
# Report recognition/mismatch/no-recall/missing separately; no grade or exclusion.
if (is.data.frame(pkg$manipulationRows)) write.csv(pkg$manipulationRows,file.path(output,'manipulation-recognition.csv'),row.names=FALSE,na='')
capture.output(sessionInfo(),file=file.path(output,'R-session-info.txt'))
writeLines(c(paste('Protocol:',pkg$protocolFingerprint),paste('Data fingerprint:',pkg$dataFingerprint),'All allocated participants retained in the descriptive files.'),file.path(output,'analysis-provenance.txt'))
approval <- sub('^--approved-plan=', '', grep('^--approved-plan=.+',args,value=TRUE))
if (!length(approval)) {message('Descriptive export complete. Inference not run: no approved plan identifier.');quit(status=0)}
writeLines(paste('Approved plan identifier supplied by analyst:',approval[[1]]),file.path(output,'approved-plan.txt'))

# Freeze these model choices in the approved plan before examining outcomes.
# Mathematical pretest is a baseline covariate, NOT baseline regulation behavior.
# The template deliberately stops on missing primary data rather than silently
# labeling complete-case results intention-to-treat. Implement the approved
# imputation/estimand and sensitivity plan when missingness is present.
primary_fields <- c('behaviorScore','preScore','arm')
if (any(!complete.cases(d[,primary_fields]))) stop('Missing primary score or baseline covariate: implement the prespecified missing-data analysis; do not fill with zero. Descriptive files were saved.')
d$arm <- factor(d$arm,levels=c('C','A','B'))
if (any(table(d$arm)<2L)) stop('Insufficient representation in one or more arms.')

hc3 <- function(model) {
  X <- model.matrix(model);e <- residuals(model);h <- hatvalues(model)
  if(qr(X)$rank<ncol(X)||any(h>=1-1e-10)||df.residual(model)<1)stop('Singular or saturated model; review the plan and sample size.')
  bread <- solve(crossprod(X));meat <- crossprod(X, X * as.numeric((e/(1-h))^2))
  bread %*% meat %*% bread
}
contrast <- function(model, weights, label) {
  b<-coef(model);L<-setNames(rep(0,length(b)),names(b));L[names(weights)]<-weights
  if (!all(names(weights) %in% names(b))) stop('A planned contrast coefficient is absent from the fitted model.')
  V<-hc3(model);estimate<-sum(L*b);se<-sqrt(drop(t(L)%*%V%*%L));df<-df.residual(model)
  if(!is.finite(se)||se<=0)stop('Degenerate uncertainty estimate.')
  t<-estimate/se;crit<-qt(.975,df)
  data.frame(contrast=label,n=nobs(model),estimate=estimate,se_HC3=se,df_approx=df,lower95=estimate-crit*se,upper95=estimate+crit*se,p=2*pt(-abs(t),df),statistic=t)
}
primary_model <- lm(behaviorScore ~ arm + preScore,data=d)
primary <- contrast(primary_model,c(armB=1),'B - C primary behavior')
write.csv(primary,file.path(output,'primary-B-C-HC3.csv'),row.names=FALSE)
secondary <- rbind(contrast(primary_model,c(armA=-1),'C - A secondary behavior'),contrast(primary_model,c(armB=1,armA=-1),'B - A secondary behavior'))
secondary$p_Holm_within_two_secondary_behavior_contrasts<-p.adjust(secondary$p,'holm')
write.csv(secondary,file.path(output,'secondary-behavior-contrasts.csv'),row.names=FALSE)

# Randomization sensitivity needs the TRUE archived allocation-block identifier.
# The current standard export does not infer it from timestamps or row order.
# If a verified randomizationBlock field is joined before execution, permuting
# B/C within blocks conditions on A positions and preserves within-block counts.
if ('randomizationBlock' %in% names(d) && !anyNA(d$randomizationBlock)) {
  bc<-d$arm %in% c('B','C');groups<-split(which(bc),d$randomizationBlock[bc])
  movable<-any(vapply(groups,function(idx)length(unique(d$arm[idx]))>1L,logical(1)))
  if(!movable)stop('No B/C exchangeable block. Verify the allocation archive.')
  set.seed(20261116);reps<-4999L;observed<-abs(primary$statistic)
  permutation_stats<-rep(NA_real_,reps)
  for(i in seq_len(reps)) {
    p<-d
    for(idx in groups)p$arm[idx]<-sample(d$arm[idx],length(idx),replace=FALSE)
    permutation_stats[i]<-abs(contrast(lm(behaviorScore~arm+preScore,data=p),c(armB=1),'permuted')$statistic)
  }
  write.csv(data.frame(comparison='B - C',replications=reps,seed=20261116,conditional_randomization_p=(1+sum(permutation_stats>=observed))/(reps+1)),file.path(output,'randomization-sensitivity.csv'),row.names=FALSE)
} else writeLines('Not run: verified original allocation blocks are absent. Do not substitute unrestricted permutation and call it the actual blocked randomization test.',file.path(output,'randomization-sensitivity-not-run.txt'))

# Secondary mathematics ANCOVA uses only reviewed objective + frozen human
# short-answer scores. Never substitute *CandidateTotal columns.
math_fields<-c('postScore','preScore','assessmentOrder','arm')
if(all(complete.cases(d[,math_fields]))) {
  d$assessmentOrder<-factor(d$assessmentOrder)
  math_formula<-if(nlevels(d$assessmentOrder)>1L)postScore~arm+preScore+assessmentOrder else postScore~arm+preScore
  math_model<-lm(math_formula,data=d)
  math<-rbind(contrast(math_model,c(armB=1),'B - C mathematics'),contrast(math_model,c(armA=-1),'C - A mathematics'),contrast(math_model,c(armB=1,armA=-1),'B - A mathematics'))
  math$p_Holm_within_three_math_contrasts<-p.adjust(math$p,'holm')
  write.csv(math,file.path(output,'secondary-mathematics-ANCOVA.csv'),row.names=FALSE)
} else writeLines('Not run: missing/unfrozen mathematics scores; apply the prespecified missing-data plan.',file.path(output,'mathematics-model-not-run.txt'))
writeLines(c('This template does not implement sample-size planning, multiple imputation, ICC, scale validation, mediation, event GLMM, or all secondary outcomes.','It reports approximate HC3 t intervals, not proof of normality or construct validity.',
'RQ4 post-allocation processes are not automatic causal mediators. Three arms do not identify a configuration-by-linked-review interaction.',
'The configuration clock records completed windows separately from common activities; creditedMs is a visible-session estimate, not attention; interrupted/open windows are not complete costs.','Retain model diagnostics, approved deviations and interpretation by the statistician.'),file.path(output,'analysis-scope.txt'))
