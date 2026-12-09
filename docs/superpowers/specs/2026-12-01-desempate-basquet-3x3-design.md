# Desempate de Básquet 3x3

## Por qué
El reglamento de Básquet 3x3 define cómo se desempata la clasificación y hoy el sistema solo aplica puntos, diferencia y goles a favor, sin enfrentamiento directo ni trazabilidad del criterio.

## Regla (aprobada por el usuario)
- Solo Básquet 3x3. El resto de las disciplinas queda como está.
- Empate en puntos entre 2 equipos: decide el partido entre ellos. Si quedó igualado o no se enfrentaron, siguen los criterios.
- Empate entre 3 o más: diferencia de goles, goles a favor, menos goles en contra.
- Si un empate de 3 o más se reduce a 2 equipos, entre esos 2 decide el enfrentamiento directo.
- Si los criterios no lo resuelven y el empate toca los cupos de clasificación, el admin define el ganador (sorteo) al finalizar la instancia. Debajo del corte no hay sorteo: quedan empatados.
- Cada desempate guarda el criterio que lo resolvió y la tabla lo muestra.

## Enfoques
- **A. Criterios por disciplina sobre el motor actual (elegido).** `disciplina.criterios_desempate` (nulo = usa los de la etapa). Básquet 3x3 recibe `PUNTOS, DIRECTO, DIFERENCIA, A_FAVOR, MENOS_EN_CONTRA`. `DIRECTO` solo aplica a grupos de exactamente 2. El motor pasa de comparar en cadena a resolver por grupos: cada grupo que se parte vuelve a empezar la lista. Con los criterios de hoy el orden resultante es idéntico.
- B. Copiar la regla a cada etapa de Básquet. Obliga a tocar la creación de etapas y las etapas ya creadas.
- C. Código especial "si la disciplina es Básquet". Frágil y no configurable.

## Diseño
- `tabla-instancia.ordenarTabla(filas, { modalidad, criterios, enfrentamientos })`. Agrega `MENOS_EN_CONTRA` y `DIRECTO`. Cada fila trae `criterio_desempate`: el criterio que la separó de su grupo empatado en puntos, o `null`.
- `enfrentamientos`: partidos `Finalizado` de la instancia con su marcador (`v_marcador_partido`). En sets cuenta sets.
- `DIRECTO` entre A y B: gana quien ganó más partidos entre ellos. Con igualdad sigue el siguiente criterio.
- Migración: `disciplina.criterios_desempate jsonb null`, se carga para Básquet (`translate(lower(nombre))` contiene `basquet`). `instancia_participante.criterio_desempate varchar(30) null`.
- `finalizar`: guarda `criterio_desempate` de cada fila. Los elegidos por el admin en un empate del corte quedan con `SORTEO`, y la bitácora registra quién y cuándo.
- Front: la tabla de la instancia muestra el criterio debajo del estado ("por enfrentamiento directo", "por sorteo"...). El aviso de empate en el corte dice "Sorteo: elegí el ganador".

## Fuera de alcance
- Softbol: no hay reglas todavía.
- Edición de criterios por disciplina en el formulario.
- La pantalla general de Clasificación y el fixture público no cambian su orden.
