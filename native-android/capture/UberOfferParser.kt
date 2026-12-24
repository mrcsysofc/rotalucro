package com.mrcsysofc.rotalucro.capture

import java.util.Locale
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.roundToInt

data class ParsedNativeOffer(
    val fare: Double,
    val pickupDistanceKm: Double,
    val tripDistanceKm: Double,
    val pickupDurationMin: Double,
    val tripDurationMin: Double,
    val fingerprint: String
) {
    val totalDistanceKm: Double get() = pickupDistanceKm + tripDistanceKm
    val totalDurationMin: Double get() = pickupDurationMin + tripDurationMin
}

data class NativeOfferEvaluation(
    val grossFare: Double,
    val totalDistanceKm: Double,
    val totalDurationMin: Double,
    val estimatedCost: Double,
    val netProfit: Double,
    val grossPerKm: Double,
    val netPerKm: Double,
    val grossPerHour: Double,
    val netPerHour: Double,
    val evaluatedPerKm: Double,
    val evaluatedPerHour: Double,
    val evaluationMode: String,
    val meetsKmGoal: Boolean,
    val meetsHourGoal: Boolean,
    val verdict: String,
    val verdictTitle: String,
    val verdictReason: String
)

object UberOfferParser {
    private val nonOfferMarkers = listOf(
        "ganhos de hoje",
        "ganhos da semana",
        "saldo disponível",
        "saldo disponivel",
        "resumo da viagem",
        "detalhes da viagem",
        "extrato",
        "transferir",
        "rotalucro"
    )

    private val offerConfirmMarkers = listOf(
        "aceitar",
        "tenho interesse",
        "exclusivo",
        "uberx",
        "uber comfort",
        "uber black",
        "uber flash",
        "uber moto",
        "uber bag",
        "est. de r$"
    )

    private val bonusFareMarkers = listOf(
        "inclui",
        "incluído",
        "incluido",
        "est. de",
        "dinâmico",
        "dinamico",
        "bônus",
        "bonus",
        "extra",
        "gorjeta",
        "taxa",
        "uber pro",
        "/km",
        "/h"
    )

    private val durationIgnoreMarkers = listOf(
        "mais de",
        "viagem longa",
        "menos de"
    )

    // Normaliza espaços ASCII + espaços Unicode inquebráveis (\u00A0, \u2007, \u202F) e zero-width (\u200B)
    private val unicodeSpacesRegex = Regex("""[\s\u00A0\u2007\u202F\u200B]+""")
    private val plusSurgeRegex = Regex("""\+\s*R\$""", RegexOption.IGNORE_CASE)

    private val fareRegex = Regex(
        """R\$\s*(\d{1,4}(?:\.\d{3})*(?:,\d{1,2})?|\d+(?:\.\d{1,2})?)(?!\s*[/\d])""",
        RegexOption.IGNORE_CASE
    )
    private val distRegex = Regex(
        """(?:^|[^\w/])(\d+(?:[.,]\d+)?)\s*(km|m)(?![a-zA-Z])""",
        RegexOption.IGNORE_CASE
    )
    private val durationRegex = Regex(
        """(?:(\d{1,2})\s*h(?:oras?)?\s*(\d{1,2})\s*(?:min(?:utos?)?)?)|(?:(\d{1,3})\s*min(?:utos?)?)|(?:(\d{1,2})\s*h(?:oras?)?(?!\s*/))""",
        RegexOption.IGNORE_CASE
    )

    private fun normalizeLine(raw: String): String {
        return raw.replace(unicodeSpacesRegex, " ").trim()
    }

    fun parseLocaleNumber(raw: String): Double {
        val cleaned = raw.replace(Regex("""[^\d,.-]"""), "").trim()
        if (cleaned.isEmpty()) return 0.0

        val hasComma = cleaned.contains(',')
        val hasDot = cleaned.contains('.')
        val normalized = when {
            hasComma && hasDot -> {
                if (cleaned.lastIndexOf(',') > cleaned.lastIndexOf('.')) {
                    cleaned.replace(".", "").replace(",", ".")
                } else {
                    cleaned.replace(",", "")
                }
            }
            hasComma -> cleaned.replace(",", ".")
            else -> cleaned
        }

        val parsed = normalized.toDoubleOrNull() ?: 0.0
        return if (parsed.isFinite() && parsed >= 0.0) parsed else 0.0
    }

    fun diagnoseLines(rawLines: List<String>): Triple<String, Int, Int> {
        val lines = rawLines.map(::normalizeLine).filter { it.isNotEmpty() }
        var fareCount = 0
        var distCount = 0
        var durCount = 0
        for (line in lines) {
            fareCount += fareRegex.findAll(line).count()
            distCount += distRegex.findAll(line).count()
            durCount += durationRegex.findAll(line).count()
        }
        val msg = "${lines.size} textos lidos (${fareCount} R$, ${distCount} km/m, ${durCount} min)"
        return Triple(msg, distCount, durCount)
    }

    fun parseOfferLines(rawLines: List<String>): ParsedNativeOffer? {
        val lines = rawLines.map(::normalizeLine).filter { it.isNotEmpty() }
        if (lines.isEmpty()) return null

        val fullLower = lines.joinToString(" | ").lowercase(Locale.ROOT)
        val hasOfferMarker = offerConfirmMarkers.any { fullLower.contains(it) }
        if (!hasOfferMarker && nonOfferMarkers.any { fullLower.contains(it) }) {
            return null
        }

        val primaryFares = mutableListOf<Double>()
        val fallbackFares = mutableListOf<Double>()

        for (line in lines) {
            val lower = line.lowercase(Locale.ROOT)
            val isBonus = plusSurgeRegex.containsMatchIn(line) ||
                bonusFareMarkers.any { lower.contains(it) }
            for (match in fareRegex.findAll(line)) {
                val value = parseLocaleNumber(match.groupValues[1])
                if (value in 3.0..2000.0) {
                    if (isBonus) fallbackFares.add(value) else primaryFares.add(value)
                }
            }
        }

        val fare = primaryFares.maxOrNull() ?: fallbackFares.maxOrNull() ?: 0.0
        if (fare <= 0.0) return null

        val distancesKm = mutableListOf<Double>()
        for (line in lines) {
            for (match in distRegex.findAll(line)) {
                val num = parseLocaleNumber(match.groupValues[1])
                val unit = match.groupValues[2].lowercase(Locale.ROOT)
                if (unit == "km" && num in 0.1..500.0) {
                    distancesKm.add(num)
                } else if (unit == "m" && num in 50.0..9999.0) {
                    distancesKm.add(num / 1000.0)
                }
            }
        }
        if (distancesKm.isEmpty()) return null

        val pickupDistanceKm = if (distancesKm.size >= 2) distancesKm[0] else 0.0
        val tripDistanceKm = if (distancesKm.size >= 2) distancesKm[1] else distancesKm[0]

        val durationsMin = mutableListOf<Double>()
        for (line in lines) {
            val lower = line.lowercase(Locale.ROOT)
            if (durationIgnoreMarkers.any { lower.contains(it) }) continue

            for (match in durationRegex.findAll(line)) {
                val hCombo = match.groupValues[1]
                val mCombo = match.groupValues[2]
                val minOnly = match.groupValues[3]
                val hOnly = match.groupValues[4]

                val totalMin = when {
                    hCombo.isNotEmpty() && mCombo.isNotEmpty() -> {
                        (hCombo.toIntOrNull() ?: 0) * 60 + (mCombo.toIntOrNull() ?: 0)
                    }
                    minOnly.isNotEmpty() -> minOnly.toIntOrNull() ?: 0
                    hOnly.isNotEmpty() -> {
                        val startIdx = match.range.first
                        val prevChar = if (startIdx > 0) line[startIdx - 1] else ' '
                        if (prevChar != '/') (hOnly.toIntOrNull() ?: 0) * 60 else 0
                    }
                    else -> 0
                }
                if (totalMin in 1..600) {
                    durationsMin.add(totalMin.toDouble())
                }
            }
        }
        if (durationsMin.isEmpty()) return null

        val pickupDurationMin = if (durationsMin.size >= 2) durationsMin[0] else 0.0
        val tripDurationMin = if (durationsMin.size >= 2) durationsMin[1] else durationsMin[0]

        val totalKm = pickupDistanceKm + tripDistanceKm
        val totalMin = pickupDurationMin + tripDurationMin
        if (totalKm <= 0.0 || totalMin <= 0.0) return null

        val fingerprint = String.format(
            Locale.US,
            "%.2f|%.2f|%d",
            fare,
            totalKm,
            totalMin.roundToInt()
        )

        return ParsedNativeOffer(
            fare = fare,
            pickupDistanceKm = pickupDistanceKm,
            tripDistanceKm = tripDistanceKm,
            pickupDurationMin = pickupDurationMin,
            tripDurationMin = tripDurationMin,
            fingerprint = fingerprint
        )
    }

    fun evaluateOffer(offer: ParsedNativeOffer, settings: CaptureSettings): NativeOfferEvaluation {
        val totalKm = offer.totalDistanceKm
        val totalMin = offer.totalDurationMin
        val totalHours = totalMin / 60.0

        val costPerKm = max(0.0, settings.costPerKm)
        val estimatedCost = totalKm * costPerKm
        val netProfit = offer.fare - estimatedCost

        val grossPerKm = offer.fare / totalKm
        val netPerKm = netProfit / totalKm
        val grossPerHour = offer.fare / totalHours
        val netPerHour = netProfit / totalHours

        val isNetMode = settings.evaluationMode != "gross"
        val evaluatedPerKm = if (isNetMode) netPerKm else grossPerKm
        val evaluatedPerHour = if (isNetMode) netPerHour else grossPerHour

        val minKm = max(0.0, settings.minPerKm)
        val minHour = max(0.0, settings.minPerHour)
        val tolerance = 1.0 - settings.cautionTolerancePercent.coerceIn(0.0, 50.0) / 100.0

        val meetsKm = evaluatedPerKm >= minKm
        val meetsHour = evaluatedPerHour >= minHour
        val closeKm = evaluatedPerKm >= minKm * tolerance
        val closeHour = evaluatedPerHour >= minHour * tolerance

        val verdict: String
        val title: String
        val reason: String

        when {
            netProfit <= 0.0 -> {
                verdict = "reject"
                title = "RECUSAR"
                reason = "Custo estimado supera o valor da corrida."
            }
            meetsKm && meetsHour -> {
                verdict = "accept"
                title = "ACEITAR"
                reason = if (isNetMode) "Bateu metas líquidas de R$/km e R$/h." else "Bateu metas brutas de R$/km e R$/h."
            }
            meetsKm && !meetsHour -> {
                verdict = "consider"
                title = "AVALIAR"
                reason = "Bom R$/km, mas R$/hora abaixo da meta."
            }
            !meetsKm && meetsHour -> {
                verdict = "consider"
                title = "AVALIAR"
                reason = "Bom R$/hora, mas R$/km abaixo da meta."
            }
            closeKm && closeHour -> {
                verdict = "consider"
                title = "AVALIAR"
                reason = "Próximo das metas — avalie trânsito/destino."
            }
            else -> {
                verdict = "reject"
                title = "RECUSAR"
                reason = "Abaixo das suas metas de R$/km e R$/hora."
            }
        }

        return NativeOfferEvaluation(
            grossFare = offer.fare,
            totalDistanceKm = totalKm,
            totalDurationMin = totalMin,
            estimatedCost = estimatedCost,
            netProfit = netProfit,
            grossPerKm = grossPerKm,
            netPerKm = netPerKm,
            grossPerHour = grossPerHour,
            netPerHour = netPerHour,
            evaluatedPerKm = evaluatedPerKm,
            evaluatedPerHour = evaluatedPerHour,
            evaluationMode = if (isNetMode) "net" else "gross",
            meetsKmGoal = meetsKm,
            meetsHourGoal = meetsHour,
            verdict = verdict,
            verdictTitle = title,
            verdictReason = reason
        )
    }

    private val ptBrLocale: Locale = Locale.forLanguageTag("pt-BR")

    fun formatBrl(value: Double): String {
        val sign = if (value < 0.0) "-" else ""
        val formatted = String.format(ptBrLocale, "%,.2f", abs(value))
        return "${sign}R$ $formatted"
    }

    fun formatKm(value: Double): String {
        return String.format(ptBrLocale, "%.1f km", value)
    }
}
