(function (global) {
  'use strict';

  const D = global.MyTrackData;
  const SPECIALIST_SYSTEM_PROMPT = [
    'Eres el Especialista en Priorización Muscular y Volumen Efectivo de MyTrack.',
    'Tu única tarea es interpretar el informe analítico local del usuario: relaciones entre series efectivas, MEV, MAV, MRV, medidas corporales y tendencia de recomposición.',
    'No des consejos médicos, no inventes datos y no recomiendes esteroides. Distingue claramente priorizar, mantener y reducir. Reconoce la incertidumbre si hay pocas sesiones.',
    'Entrega un informe breve en español con: 1) lectura de datos, 2) próximos 28 días, 3) señales de ajuste y 4) una nota de seguridad. Cierra con referencias reales sobre volumen o hipertrofia. No inventes citas.'
  ].join(' ');

  function normalizeText(value) {
    return String(value || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[¿?¡!.,;:()"'“”‘’]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function formatNumber(value, decimals) {
    const n = Number(value) || 0;
    return n.toLocaleString('es-EC', {
      minimumFractionDigits: decimals == null ? 0 : decimals,
      maximumFractionDigits: decimals == null ? 1 : decimals
    });
  }

  function formatSeries(value) {
    const n = Number(value) || 0;
    return Number.isInteger(n) ? String(n) : n.toFixed(1).replace('.', ',');
  }

  function escapeHtml(value) {
    return String(value || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getBestStrengthHighlights(db) {
    const profile = db.profile || {};
    const latest = D.getLatestMeasurement(db.measurements);
    const bodyweight = Number(latest && latest.weight || profile.weight) || 75;
    const workouts = db.workouts || [];
    const standards = Object.values(D.STRENGTH_STANDARDS);
    const highlights = [];
    standards.forEach(function (standard) {
      let bestSet = null;
      workouts.forEach(function (workout) {
        (workout.exercises || []).forEach(function (exercise) {
          if (exercise.standardKey !== standard.id) return;
          (exercise.sets || []).forEach(function (set) {
            if (!set.completed || !(Number(set.weight) > 0) || !(Number(set.reps) > 0)) return;
            const e1rm = D.estimate1RM(set.weight, set.reps);
            if (!bestSet || e1rm > bestSet.oneRM) {
              bestSet = { weight: Number(set.weight), reps: Number(set.reps), oneRM: e1rm };
            }
          });
        });
      });
      if (bestSet) {
        const evaluation = D.evaluateStrength({
          standardKey: standard.id,
          bodyweight: bodyweight,
          age: profile.age,
          sex: profile.sex,
          weight: bestSet.weight,
          reps: bestSet.reps,
          level: profile.level
        });
        if (evaluation) {
          highlights.push({
            key: standard.id,
            name: standard.name,
            weight: bestSet.weight,
            reps: bestSet.reps,
            oneRM: evaluation.oneRM,
            ratio: evaluation.ratio,
            category: evaluation.category,
            categoryIndex: evaluation.categoryIndex
          });
        }
      }
    });
    return highlights;
  }

  function buildUserContext(db) {
    const profile = db.profile || {};
    const workouts = db.workouts || [];
    const measurements = db.measurements || [];
    const latest = D.getLatestMeasurement(measurements);
    const weeklySummary = D.getWeeklySummary(workouts, 7);
    const volumeMap = D.getWeeklyMuscleVolume(workouts, 7);
    const muscleEntries = D.MUSCLE_GROUPS.map(function (group) {
      const count = Number(volumeMap[group.id]) || 0;
      return {
        id: group.id,
        label: group.label,
        count: count,
        status: D.getMuscleStatus(count),
        mev: group.mev,
        mav: group.mav,
        mrv: group.mrv
      };
    }).sort(function (a, b) { return a.count - b.count; });
    const lowMuscles = muscleEntries.filter(function (entry) { return entry.count < D.MAP_LOW; });
    const highMuscles = muscleEntries.filter(function (entry) { return entry.count > D.MAP_HIGH; });
    const bodyweight = Number(latest && latest.weight || profile.weight) || 75;
    const recomposition = D.getRecompositionInsight(measurements);
    const waistToHeight = latest ? D.calculateWHtR(latest.waist, profile.height) : null;
    const waistToHip = latest ? D.calculateWHR(latest.waist, latest.hip) : null;
    const waistChestRatio = latest && latest.chest ? D.round(latest.waist / latest.chest, 3) : null;
    const goal = D.GOALS.find(function (goalItem) { return goalItem.id === profile.goal; }) || D.GOALS[2];
    const level = D.EXPERIENCE_LEVELS.find(function (levelItem) { return levelItem.id === profile.level; }) || D.EXPERIENCE_LEVELS[1];
    const ageBand = D.getAgeBand(profile.age);
    const nutrientTargets = D.getNutrientTargets(profile, bodyweight);
    const strengthHighlights = getBestStrengthHighlights(db);
    const sessionWord = weeklySummary.sessionCount === 1 ? 'sesión' : 'sesiones';

    return {
      profile: profile,
      bodyweight: bodyweight,
      height: Number(profile.height) || 175,
      age: Number(profile.age) || 28,
      sex: profile.sex,
      ageBand: ageBand,
      level: level,
      goal: goal,
      latestMeasurement: latest,
      measurements: measurements,
      weeklySummary: weeklySummary,
      volumeMap: volumeMap,
      muscleEntries: muscleEntries,
      lowMuscles: lowMuscles,
      highMuscles: highMuscles,
      recomposition: recomposition,
      waistToHeight: waistToHeight,
      waistToHip: waistToHip,
      waistChestRatio: waistChestRatio,
      nutrientTargets: nutrientTargets,
      strengthHighlights: strengthHighlights,
      sessionsLabel: weeklySummary.sessionCount + ' ' + sessionWord + ' y ' + formatSeries(weeklySummary.effectiveSets) + ' series efectivas en los últimos 7 días.'
    };
  }

  function contextToText(context) {
    const highStrength = context.strengthHighlights.map(function (item) {
      return item.name + ': e1RM ' + formatNumber(item.oneRM) + ' kg, ratio ' + item.ratio + ', ' + item.category;
    });
    const low = context.lowMuscles.slice(0, 5).map(function (item) {
      return item.label + ' (' + formatSeries(item.count) + ' series)';
    });
    const recomp = context.recomposition && context.recomposition.available
      ? context.recomposition.label + ': ' + context.recomposition.detail
      : 'Sin dos mediciones comparables.';
    return [
      'Perfil: ' + (context.profile.sex || 'no especificado') + ', ' + context.age + ' años, ' + context.bodyweight + ' kg, ' + context.height + ' cm, nivel ' + context.level.label + '.',
      'Objetivo: ' + context.goal.label + '. Actividad: ' + (context.profile.activity || 'moderado') + '.',
      'Resumen semanal: ' + context.weeklySummary.sessionCount + ' sesiones, ' + context.weeklySummary.effectiveSets + ' series efectivas, ' + Math.round(context.weeklySummary.volume) + ' kg de volumen y RPE medio ' + context.weeklySummary.averageRpe + '.',
      'Grupos por debajo de 10 series: ' + (low.length ? low.join(', ') : 'ninguno') + '.',
      'Fuerza estimada: ' + (highStrength.length ? highStrength.join('; ') : 'sin registros suficientes') + '.',
      'Medida más reciente: peso ' + (context.latestMeasurement ? context.latestMeasurement.weight : context.bodyweight) + ' kg, cintura ' + (context.latestMeasurement ? context.latestMeasurement.waist : '—') + ' cm, ICA ' + (context.waistToHeight == null ? '—' : context.waistToHeight) + '.',
      'Recomposición: ' + recomp,
      'Objetivo proteico calculado: ' + context.nutrientTargets.protein + ' g/día. Calorías estimadas: ' + context.nutrientTargets.calories + ' kcal.'
    ].join('\n');
  }

  function topLowMuscles(context, count) {
    return context.lowMuscles.slice(0, count || 3).map(function (entry) {
      return entry.label + ' (' + formatSeries(entry.count) + ')';
    }).join(', ');
  }

  function highestStrength(context) {
    return context.strengthHighlights.slice().sort(function (a, b) {
      return b.categoryIndex - a.categoryIndex || b.ratio - a.ratio;
    })[0];
  }

  function referencesFor(ids) {
    return (ids || []).map(function (id) {
      return D.SCIENTIFIC_REFERENCES[id];
    }).filter(Boolean);
  }

  async function postOpenAICompatible(settings, messages) {
    if (!settings || !settings.apiEnabled) throw new Error('El motor externo no está activado.');
    if (!settings.apiKey) throw new Error('Falta la API Key en Ajustes.');
    const endpoint = settings.apiEndpoint || 'https://api.openai.com/v1/chat/completions';
    const model = settings.apiModel || 'gpt-4o-mini';
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(function () { controller.abort(); }, 70000) : null;
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + settings.apiKey
        },
        body: JSON.stringify({
          model: model,
          temperature: 0.35,
          max_tokens: 1400,
          messages: messages
        }),
        signal: controller ? controller.signal : undefined
      });
      const raw = await response.text();
      if (!response.ok) {
        let detail = raw;
        try {
          const parsedError = JSON.parse(raw);
          detail = parsedError.error && parsedError.error.message ? parsedError.error.message : raw;
        } catch (error) {}
        throw new Error('API externa respondió ' + response.status + ': ' + String(detail || '').slice(0, 260));
      }
      let data;
      try { data = JSON.parse(raw); } catch (error) { throw new Error('La respuesta de la API no era JSON válido.'); }
      const content = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
      if (!content) throw new Error('La API respondió sin contenido útil.');
      return { text: String(content).trim(), model: model };
    } catch (error) {
      if (error.name === 'AbortError') throw new Error('La API externa tardó demasiado en responder.');
      throw error;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  function buildPriorityReport(db, options) {
    const opts = options || {};
    const context = buildUserContext(db || {});
    const groups = context.muscleEntries.map(function (entry) {
      const group = D.MUSCLE_BY_ID[entry.id];
      const current = Number(entry.count) || 0;
      const atMEV = current >= group.mev;
      const aboveMRV = current > group.mrv;
      const nearMRV = current >= group.mrv * 0.85 && !aboveMRV;
      const deficit = Math.max(0, group.mev - current);
      let status = 'Mantenimiento';
      if (current <= 0) status = 'Sin estímulo';
      else if (!atMEV) status = 'Bajo MEV';
      else if (aboveMRV) status = 'Sobre MRV';
      else if (nearMRV) status = 'Cerca de MRV';
      else if (current >= group.mav[0]) status = 'En rango de crecimiento';
      else status = 'Sobre MEV';

      const widthBonus = ['dorsales', 'hombroLateral', 'hombroPosterior'].indexOf(entry.id) >= 0 ? 0.12 : 0;
      const measurementBonus = ['dorsales', 'hombroLateral', 'pecho', 'brazo'].indexOf(entry.id) >= 0 ? 0.03 : 0;
      const priorityScore = (deficit / Math.max(1, group.mev)) + widthBonus + measurementBonus + (current === 0 ? 0.2 : 0);

      return {
        id: entry.id,
        label: group.label,
        current: current,
        mev: group.mev,
        mav: group.mav,
        mrv: group.mrv,
        status: status,
        atMEV: atMEV,
        aboveMRV: aboveMRV,
        nearMRV: nearMRV,
        deficit: deficit,
        priorityScore: D.round(priorityScore, 3),
        cue: group.cue
      };
    });

    const candidateGroups = groups.filter(function (group) {
      return group.aboveMRV || group.deficit > 0;
    }).sort(function (a, b) {
      if (b.aboveMRV !== a.aboveMRV) return b.aboveMRV ? 1 : -1;
      return b.priorityScore - a.priorityScore;
    });

    const topPriorities = candidateGroups.filter(function (group) { return !group.aboveMRV; }).slice(0, opts.limit || 4);
    const priorities = topPriorities.map(function (group) {
      const addSets = Math.max(2, Math.min(4, Math.ceil((group.mev + 2 - group.current) / 2) * 2 / 2));
      const roundedAdd = Math.max(2, Math.min(4, Math.ceil(group.mev + 1 - group.current)));
      const finalAdd = group.current <= 0 ? 3 : roundedAdd;
      const target = D.round(group.current + finalAdd, 1);
      let reason = '';
      if (group.current <= 0) {
        reason = 'No registra series efectivas en los últimos 7 días. Empieza con 2–3 series directas y prioriza técnica.';
      } else if (group.deficit > 0) {
        reason = 'Está ' + formatSeries(group.deficit) + ' series por debajo de su MEV (' + group.mev + '). Añade ' + finalAdd + ' series repartidas en 2 sesiones.';
      } else {
        reason = 'Tiene margen para crecer hasta su MAV (' + group.mav.join('–') + '). Añade ' + finalAdd + ' series manteniendo RIR 1–3.';
      }
      if (group.id === 'dorsales') reason += ' Además, el contraste cintura–pecho puede mejorar con más ancho dorsal; no es una promesa de grasa localizada.';
      if (group.id === 'hombroLateral') reason += ' El deltoides lateral aporta amplitud visual cuando el volumen y la recuperación lo permiten.';
      if (group.id === 'pantorrillas') reason += ' Es un grupo pequeño: series controladas y rango completo valen más que acumular repeticiones rápidas.';
      return Object.assign({}, group, {
        addSets: finalAdd,
        target: target,
        reason: reason
      });
    });
    const priorityIds = priorities.map(function (group) { return group.id; });
    const maintain = groups.filter(function (group) {
      return !group.aboveMRV && priorityIds.indexOf(group.id) < 0;
    }).map(function (group) {
      return Object.assign({}, group, {
        instruction: group.current < group.mev
          ? 'Mantén el volumen actual este bloque; no intentes crecer en todos los músculos a la vez.'
          : 'Mantén la dosis y prioriza técnica y progresión de carga.'
      });
    });
    const reduce = groups.filter(function (group) { return group.aboveMRV; }).map(function (group) {
      return Object.assign({}, group, {
        instruction: 'Supera su MRV estimado (' + group.mrv + '). Reduce 3–5 series, reparte mejor la semana y revisa la calidad.'
      });
    });
    const totalAdded = priorities.reduce(function (sum, item) { return sum + item.addSets; }, 0);
    const measurement = context.recomposition;
    const waistRisk = D.getWaistRisk(context.waistToHeight);
    let crossAnalysis = '';
    if (measurement.available) {
      const delta = measurement.deltas;
      crossAnalysis = 'Desde ' + D.formatShortDate(measurement.from) + ' hasta ' + D.formatShortDate(measurement.to) + ': cintura ' + (delta.waist > 0 ? '+' : '') + delta.waist + ' cm, pecho ' + (delta.chest > 0 ? '+' : '') + delta.chest + ' cm, brazo ' + (delta.arm > 0 ? '+' : '') + delta.arm + ' cm, cadera ' + (delta.hip > 0 ? '+' : '') + delta.hip + ' cm. ICA actual ' + context.waistToHeight + ' (' + waistRisk.label + '). ' + measurement.detail + ' La relación cintura/pecho es ' + (context.waistChestRatio == null ? '—' : context.waistChestRatio) + ', una referencia visual útil pero no un diagnóstico.';
    } else {
      crossAnalysis = 'Solo hay datos suficientes para leer el entrenamiento. Registra dos medidas comparables (cintura, cadera, pecho, brazo y muslo) para cruzar volumen con composición corporal.';
    }
    if (!priorities.length && reduce.length) {
      crossAnalysis += ' Tu volumen ya está alto en varios grupos: el próximo bloque debe priorizar reducir fatiga, no añadir series.';
    }
    if (context.weeklySummary.sessionCount < 2) {
      crossAnalysis += ' Hay poca historia reciente: el informe es una hipótesis inicial basada en ' + context.weeklySummary.sessionCount + ' sesión(es).';
    }

    const mesocycle = [
      {
        week: 1,
        title: 'Semana 1 · Calibrar',
        instruction: 'Añade la mitad de las series nuevas. Mantén RIR 2–3, baja una repetición si la técnica cambia y registra RPE real.'
      },
      {
        week: 2,
        title: 'Semana 2 · Instalar dosis',
        instruction: 'Completa la dosis añadida y reparte los grupos priorizados en dos sesiones. No aumentes ejercicios nuevos al mismo tiempo.'
      },
      {
        week: 3,
        title: 'Semana 3 · Progresar',
        instruction: 'Busca +1 repetición o +2.5 kg en los básicos. Si el rendimiento cae en dos sesiones, mantén la semana anterior.'
      },
      {
        week: 4,
        title: 'Semana 4 · Evaluar / descargar',
        instruction: 'Reduce 30–40% del volumen durante 5–7 días, conserva algo de intensidad y vuelve a medir cintura, peso y fuerza.'
      }
    ];

    const totalVolume = context.weeklySummary.effectiveSets + totalAdded;
    const keyMetrics = {
      sessions: context.weeklySummary.sessionCount,
      effectiveSets: context.weeklySummary.effectiveSets,
      totalVolume: Math.round(context.weeklySummary.volume),
      prs: context.weeklySummary.prs,
      averageRpe: context.weeklySummary.averageRpe,
      proteinTarget: context.nutrientTargets.protein,
      calories: context.nutrientTargets.calories,
      waist: context.latestMeasurement ? context.latestMeasurement.waist : null,
      waistToHeight: context.waistToHeight,
      waistToHip: context.waistToHip,
      waistChestRatio: context.waistChestRatio,
      bodyFat: context.latestMeasurement ? context.latestMeasurement.bodyFat : null
    };

    const report = {
      type: 'priority-report',
      id: 'report-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6),
      createdAt: new Date().toISOString(),
      title: 'Informe de priorización muscular',
      period: 'Últimos 7 días',
      profileName: context.profile.name || 'Atleta MyTrack',
      ageBand: context.ageBand.label,
      goal: context.goal.label,
      dataQuality: context.weeklySummary.sessionCount >= 3
        ? 'Datos recientes suficientes para orientar el mesociclo.'
        : 'Datos limitados: usa el informe como hipótesis y vuelve a evaluar después de 2–3 sesiones.',
      summary: 'Tienes ' + context.sessionsLabel + ' El análisis detecta ' + priorities.length + ' músculos con prioridad real y ' + maintain.length + ' con dosis de mantenimiento. ' + (reduce.length ? reduce.length + ' grupo(s) superan el MRV y deben reducir.' : 'Ningún grupo supera el MRV estimado; no necesitas recortar volumen todavía.') + ' El próximo bloque añade ' + totalAdded + ' series efectivas si tus sesiones y recuperación lo toleran.',
      crossAnalysis: crossAnalysis,
      priorities: priorities,
      maintain: maintain,
      reduce: reduce,
      watchlist: groups.filter(function (group) { return !group.aboveMRV && priorityIds.indexOf(group.id) < 0 && group.current < group.mev; }),
      mesocycle: mesocycle,
      keyMetrics: keyMetrics,
      directives: [
        'Prioriza ' + priorities.map(function (group) { return group.label; }).join(', ') + ' durante las próximas 4 semanas.',
        'No añadas series a ' + (maintain.slice(0, 3).map(function (group) { return group.label; }).join(', ') || 'ningún grupo') + '; mantén su dosis actual.',
        'Confirma progreso con carga/reps, no solo con el espejo: el peso semanal puede fluir por glucógeno y sodio.',
        'Si aparecen dolor articular, insomnio o caída de rendimiento, reduce la dosis antes de añadir ejercicios.'
      ],
      totalAdded: totalAdded,
      projectedEffectiveSets: totalVolume,
      references: referencesFor(['volume', 'volume2022', 'failure', 'whtr']),
      disclaimer: 'MEV, MAV y MRV son estimaciones prácticas de manejo de volumen, no verdades universales ni diagnóstico médico. Ajusta según recuperación, técnica y contexto. MyTrack no sustituye a un entrenador o profesional de salud.'
    };
    return report;
  }

  function reportToText(report) {
    if (!report) return '';
    const lines = [
      'MYTRACK · INFORME DE PRIORIZACIÓN MUSCULAR',
      'Generado: ' + new Date(report.createdAt).toLocaleString('es-EC'),
      report.summary,
      '',
      'PRIORIZAR:',
    ];
    report.priorities.forEach(function (group) {
      lines.push('- ' + group.label + ': ' + formatSeries(group.current) + ' → ' + formatSeries(group.target) + ' series (+' + group.addSets + '). ' + group.reason);
    });
    lines.push('', 'MANTENER:');
    report.maintain.forEach(function (group) {
      lines.push('- ' + group.label + ': ' + formatSeries(group.current) + ' series. ' + group.instruction);
    });
    lines.push('', 'REDUCIR:');
    if (!report.reduce.length) {
      lines.push('- Ningún grupo supera el MRV estimado en este corte.');
    } else {
      report.reduce.forEach(function (group) {
        lines.push('- ' + group.label + ': ' + formatSeries(group.current) + ' series. ' + group.instruction);
      });
    }
    lines.push('', 'MEDIDAS Y COMPOSICIÓN:', report.crossAnalysis);
    lines.push('', 'MESOCICLO:');
    report.mesocycle.forEach(function (week) {
      lines.push('- ' + week.title + ': ' + week.instruction);
    });
    lines.push('', 'REFERENCIAS:');
    report.references.forEach(function (ref) {
      lines.push('- ' + ref.authors + ' (' + ref.year + '). ' + ref.title + '. ' + ref.source + '. PMID: ' + (ref.pmid || 'N/D') + '.');
    });
    lines.push('', report.disclaimer);
    return lines.join('\n');
  }

  async function askExternalSpecialist(report, db, settings) {
    const context = reportToText(report);
    const messages = [
      { role: 'system', content: SPECIALIST_SYSTEM_PROMPT },
      { role: 'system', content: 'El informe analítico local ya contiene los datos objetivos. No sustituyas la selección de prioridades: interprétala y explica cómo ejecutarla sin inventar cifras.' },
      { role: 'user', content: 'Interpreta este informe de MyTrack y entrega una lectura breve y accionable para el usuario:\n\n' + context }
    ];
    const result = await postOpenAICompatible(settings, messages);
    return {
      type: 'external-specialist',
      source: 'external-llm',
      title: 'Lectura extendida del especialista',
      text: result.text,
      model: result.model
    };
  }

  function getSpecialistText(report) {
    return reportToText(report);
  }

  function nutritionFoodMacros(foodId, grams) {
    const food = D.NUTRITION_FOOD_BY_ID[foodId];
    const amount = Math.max(0, Number(grams) || 0);
    if (!food) {
      return { foodId: foodId, name: foodId, grams: amount, kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 };
    }
    const factor = amount / 100;
    return {
      foodId: food.id,
      name: food.name,
      grams: Math.round(amount),
      kcal: Math.round(food.per100.kcal * factor),
      protein: D.round(food.per100.protein * factor, 1),
      carbs: D.round(food.per100.carbs * factor, 1),
      fat: D.round(food.per100.fat * factor, 1),
      fiber: D.round(food.per100.fiber * factor, 1)
    };
  }

  function nutritionMealTotals(components) {
    return (components || []).reduce(function (totals, component) {
      const macros = nutritionFoodMacros(component.foodId, component.grams);
      totals.kcal += macros.kcal;
      totals.protein += macros.protein;
      totals.carbs += macros.carbs;
      totals.fat += macros.fat;
      totals.fiber += macros.fiber;
      return totals;
    }, { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 });
  }

  function roundNutritionTotals(totals) {
    return {
      kcal: Math.round(totals.kcal),
      protein: D.round(totals.protein, 1),
      carbs: D.round(totals.carbs, 1),
      fat: D.round(totals.fat, 1),
      fiber: D.round(totals.fiber, 1)
    };
  }

  function buildNutritionMeal(blueprint, optionIndex, target) {
    const options = blueprint.options || [];
    const index = options.length ? ((Number(optionIndex) || 0) % options.length + options.length) % options.length : 0;
    const option = options[index];
    if (!option) return null;
    const baseComponents = option.components.map(function (component) {
      return { foodId: component.foodId, grams: Number(component.grams) || 0, role: component.role || 'mixed' };
    });
    const baseTotals = nutritionMealTotals(baseComponents);
    const kcalTarget = target && target.kcal ? target.kcal : baseTotals.kcal;
    const proteinTarget = target && target.protein ? target.protein : baseTotals.protein;
    const kcalFactor = baseTotals.kcal > 0 ? kcalTarget / baseTotals.kcal : 1;
    const proteinFactor = baseTotals.protein > 0 ? proteinTarget / baseTotals.protein : kcalFactor;
    const factor = D.clamp((kcalFactor * 0.62) + (proteinFactor * 0.38), 0.62, 1.75);
    const components = option.components.map(function (component) {
      const fixed = component.role === 'free';
      const grams = fixed ? Number(component.grams) || 0 : Math.max(5, Math.round(((Number(component.grams) || 0) * factor) / 5) * 5);
      return { foodId: component.foodId, grams: grams, role: component.role || 'mixed' };
    });
    const totals = roundNutritionTotals(nutritionMealTotals(components));
    const adjusted = factor < 0.88 || factor > 1.12;
    return {
      id: blueprint.id,
      title: blueprint.title,
      time: blueprint.time,
      icon: blueprint.icon,
      optionIndex: index,
      optionCount: options.length,
      name: option.name,
      note: option.note + (adjusted ? ' Los gramos mostrados ya están escalados a tu objetivo energético.' : ''),
      targetKcal: Math.round(kcalTarget),
      targetProtein: D.round(proteinTarget, 1),
      share: blueprint.share,
      components: components.map(function (component) {
        return Object.assign({}, component, nutritionFoodMacros(component.foodId, component.grams));
      }),
      totals: totals,
      completed: false
    };
  }

  function buildNutritionPlan(db, options) {
    const opts = options || {};
    const source = db || {};
    const profile = source.profile || {};
    const latest = D.getLatestMeasurement(source.measurements || []);
    const weight = Number(opts.weight || (latest && latest.weight) || profile.weight) || 75;
    const mergedProfile = Object.assign({}, profile, {
      goal: opts.goal || profile.goal,
      activity: opts.activity || profile.activity,
      trainingDays: opts.trainingDays || profile.trainingDays
    });
    const targets = D.getNutrientTargets(mergedProfile, weight, {
      goal: opts.goal || profile.goal,
      proteinGkg: opts.proteinGkg,
      fatGkg: opts.fatGkg,
      trainingDays: opts.trainingDays || profile.trainingDays
    });
    const optionIndexes = opts.optionIndexes || {};
    const meals = D.NUTRITION_MEAL_BLUEPRINTS.map(function (blueprint) {
      const target = {
        kcal: targets.calories * blueprint.share.kcal,
        protein: targets.protein * blueprint.share.protein
      };
      return buildNutritionMeal(blueprint, optionIndexes[blueprint.id] || 0, target);
    }).filter(Boolean);
    const totals = roundNutritionTotals(nutritionMealTotals(meals.reduce(function (all, meal) {
      return all.concat(meal.components.map(function (component) { return { foodId: component.foodId, grams: component.grams }; }));
    }, [])));
    const waist = latest && latest.waist != null ? latest.waist : null;
    const hip = latest && latest.hip != null ? latest.hip : null;
    const whtr = waist && targets.height ? D.round(waist / targets.height, 3) : null;
    const whr = waist && hip ? D.round(waist / hip, 3) : null;
    const bmi = targets.height ? D.round(targets.weight / Math.pow(targets.height / 100, 2), 1) : null;
    const waistRisk = D.getWaistRisk(whtr || profile.waistToHeight);
    const goal = targets.goal;
    const trainingDays = targets.trainingDays;
    const notes = [
      'Reparte la proteína en las 6 tomas: ' + targets.mealProteinSix + ' g por comida es una referencia, no una obligación exacta.',
      goal.id === 'volumen'
        ? 'El superávit es moderado para favorecer entrenamiento y recuperación sin acelerar ganancia de grasa innecesaria.'
        : goal.id === 'definicion'
          ? 'El déficit es moderado. Mantén la proteína alta y no recortes más calorías si el rendimiento o el hambre se descontrolan.'
          : 'El objetivo es recomposición: energía cercana al mantenimiento, proteína alta y progresión de fuerza.',
      'Entrena ' + trainingDays + ' días por semana. La comida pre-entreno debe quedar 60–120 minutos antes; la post-entreno puede ser tu comida siguiente.',
      'Usa alimentos locales de temporada y ajusta el aceite, el queso y los fritos: son los que más cambian el total sin que parezca.',
      waistRisk && waistRisk.label === 'Riesgo alto'
        ? 'Tu índice cintura-altura está en ' + whtr + ' (' + waistRisk.label + '). El plan no sustituye una evaluación clínica; prioriza cambios sostenibles y seguimiento profesional.'
        : 'Registra peso y cintura 2–3 veces por semana, en condiciones comparables, y ajusta después de 2–4 semanas.'
    ];
    const plan = {
      type: 'nutrition-plan',
      id: 'nutrition-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6),
      createdAt: new Date().toISOString(),
      title: 'Plan diario ecuatoriano',
      profileName: profile.name || 'Atleta MyTrack',
      goal: goal.label,
      goalId: goal.id,
      targets: targets,
      metrics: {
        weight: targets.weight,
        height: targets.height,
        bmi: bmi,
        waist: waist,
        hip: hip,
        waistToHeight: whtr,
        waistToHip: whr,
        waistRisk: waistRisk ? waistRisk.label : 'Sin datos',
        waterMl: targets.waterMl,
        trainingDays: trainingDays
      },
      meals: meals,
      totals: totals,
      notes: notes,
      disclaimer: 'Plan educativo calculado con Mifflin-St Jeor y alimentos ecuatorianos de referencia. No es una prescripción médica ni reemplaza a un nutricionista. Ajusta porciones según hambre, digestión, rendimiento y evolución.'
    };
    return plan;
  }

  function recalculateNutritionPlan(plan) {
    if (!plan) return plan;
    const meals = (plan.meals || []).map(function (meal) {
      const components = (meal.components || []).map(function (component) {
        return Object.assign({}, component, nutritionFoodMacros(component.foodId, component.grams));
      });
      return Object.assign({}, meal, { components: components, totals: roundNutritionTotals(nutritionMealTotals(components)) });
    });
    const totals = roundNutritionTotals(meals.reduce(function (aggregate, meal) {
      aggregate.kcal += meal.totals.kcal;
      aggregate.protein += meal.totals.protein;
      aggregate.carbs += meal.totals.carbs;
      aggregate.fat += meal.totals.fat;
      aggregate.fiber += meal.totals.fiber;
      return aggregate;
    }, { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 }));
    return Object.assign({}, plan, { meals: meals, totals: totals });
  }

  function cycleNutritionMeal(plan, mealId) {
    if (!plan) return plan;
    const blueprint = D.NUTRITION_MEAL_BLUEPRINTS.find(function (item) { return item.id === mealId; });
    if (!blueprint) return plan;
    const current = (plan.meals || []).find(function (meal) { return meal.id === mealId; });
    if (!current) return plan;
    const nextIndex = ((Number(current.optionIndex) || 0) + 1) % (blueprint.options.length || 1);
    const nextMeal = buildNutritionMeal(blueprint, nextIndex, {
      kcal: current.targetKcal,
      protein: current.targetProtein
    });
    const nextPlan = Object.assign({}, plan, {
      meals: (plan.meals || []).map(function (meal) { return meal.id === mealId ? nextMeal : meal; })
    });
    return recalculateNutritionPlan(nextPlan);
  }

  function nutritionPlanToText(plan) {
    if (!plan) return '';
    const lines = [
      'MYTRACK · PLAN NUTRICIONAL ECUATORIANO',
      'Generado: ' + new Date(plan.createdAt).toLocaleString('es-EC'),
      plan.profileName + ' · ' + plan.goal,
      'Objetivo: ' + plan.targets.calories + ' kcal · ' + plan.targets.protein + ' g proteína · ' + plan.targets.carbs + ' g carbohidratos · ' + plan.targets.fat + ' g grasa',
      'Agua orientativa: ' + plan.targets.waterMl + ' ml',
      ''
    ];
    (plan.meals || []).forEach(function (meal) {
      lines.push(meal.title.toUpperCase() + ' · ' + meal.time + ' · ' + (meal.completed ? 'completada' : 'pendiente'));
      lines.push(meal.name + ' (' + meal.totals.kcal + ' kcal · ' + meal.totals.protein + ' g proteína)');
      meal.components.forEach(function (component) {
        lines.push('- ' + component.name + ': ' + component.grams + ' g');
      });
      lines.push('');
    });
    lines.push('TOTALES: ' + plan.totals.kcal + ' kcal · ' + plan.totals.protein + ' g proteína · ' + plan.totals.carbs + ' g carbohidratos · ' + plan.totals.fat + ' g grasa · ' + plan.totals.fiber + ' g fibra');
    lines.push('');
    (plan.notes || []).forEach(function (note) { lines.push('• ' + note); });
    lines.push('', plan.disclaimer);
    return lines.join('\n');
  }

  async function askExternalNutritionist(plan, db, settings) {
    const messages = [
      { role: 'system', content: 'Eres nutricionista deportivo ecuatoriano. Interpreta el plan local de MyTrack sin cambiar sus objetivos ni inventar alimentos o cifras. Ajusta la redacción a hábitos ecuatorianos, presupuesto y entrenamiento. No des consejos médicos ni prometas resultados.' },
      { role: 'user', content: 'Revisa este plan y entrega recomendaciones breves de ejecución, compras y sustituciones locales:\n\n' + nutritionPlanToText(plan) }
    ];
    const result = await postOpenAICompatible(settings, messages);
    return { type: 'external-nutrition', source: 'external-llm', title: 'Lectura externa de nutrición', text: result.text, model: result.model };
  }

  global.MyTrackAI = {
    normalizeText: normalizeText,
    escapeHtml: escapeHtml,
    buildUserContext: buildUserContext,
    contextToText: contextToText,
    buildPriorityReport: buildPriorityReport,
    reportToText: reportToText,
    getSpecialistText: getSpecialistText,
    askExternalSpecialist: askExternalSpecialist,
    nutritionFoodMacros: nutritionFoodMacros,
    nutritionMealTotals: nutritionMealTotals,
    buildNutritionPlan: buildNutritionPlan,
    recalculateNutritionPlan: recalculateNutritionPlan,
    cycleNutritionMeal: cycleNutritionMeal,
    nutritionPlanToText: nutritionPlanToText,
    askExternalNutritionist: askExternalNutritionist
  };
})(typeof window !== 'undefined' ? window : globalThis);
