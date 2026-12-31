import { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SelectorColores } from '../components/SelectorColores';
import { coloresClasicos, normalizarColores, type ColoresMascota } from '../game/colores';
import { Adopcion } from '../components/Adopcion';
import { BotonTienda, TiendaAccesorios } from '../components/TiendaAccesorios';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CabeceraTorneo } from '../components/CabeceraTorneo';
import { Campana } from '../components/Campana';
import { Texto } from '../components/Texto';
import { Boton, Rotulo, Sutil, Tarjeta } from '../components/ui';
import { VistaMascota } from '../components/VistaMascota';
import { SpriteMascota } from '../components/SpriteMascota';
import { CasaMascota } from '../components/CasaMascota';
import { animoDelPuesto, fraseDelPuesto } from '../game/puesto';
import { useApp } from '../estado/AppContext';
import { desbloqueadosDe, normalizarAccesorios } from '../game/accesorios';
import { mueblesDe, normalizarCasa } from '../game/casa';
import { colorDeTorneo } from '../game/emblema';
import { edadDe, edadEnTexto, type Edad } from '../game/edad';
import { fechaJuego } from '../game/fecha';
import {
  COMIDAS,
  COSTE_READOPTAR,
  cambiosLibresDe,
  diasParaJubilar,
  impedimentoParaJubilar,
  jubiladasDe,
  COSTE_RESUCITAR,
  ESPECIES,
  empeora,
  impedimentoParaRevivir,
  NECESIDAD_DIARIA,
  TOPE_DESPENSA,
  comioEl,
  crecimientoDe,
  tallaDe,
  tamanoDe,
  LARGO_NOMBRE,
  PESO_NORMAL,
  type Especie,
  type Hechura,
  type Estado,
  type Mascota,
  estadoAhora,
  hechuraDe,
  horasDeVeneno,
  pelotazosDe,
  bocadosParaQuitarla,
  sinMascotaViva,
  COSTE_VENENO,
  VENENO_GOLPES,
  SALUD_POR_MANZANA,
  SALUD_POR_MANZANA_CON_VENENO,
  puedePintarse,
} from '../game/mascotas';
import { beneficiosEnTexto } from '../game/beneficios';
import { estiloDe, NOMBRE_SITUACION, situacionDe } from '../game/estilo';
import { ManzanaEnvenenada } from '../components/ManzanaEnvenenada';
import { NOMBRE_ESPECIE } from '../game/tiers';
import {
  comidasDeHoy,
  cuandoFue,
  fraseDeVisita,
  ultimasVisitas,
  type VisitaGuardada,
} from '../game/visitas';
import { colores, espaciado, fuentes, radio, texto as escala } from '../tema';

type Props = {
  torneoId: string;
  /**
   * De quién es la que se mira. Sin él, o si es el mío, es la mía; si es de
   * otro, se abre de visita: se la puede cuidar, pero lo que es sólo de su
   * dueño —el nombre, su despensa, su libro de visitas— no se toca ni se ve.
   */
  duenyo?: string;
  volver?: () => void;
  irAlParque: () => void;
  /** A ver a las jubiladas de la liga. */
  irALaResidencia: () => void;
  /** Desde la campana: a la mascota de otro, a salvarla. */
  irAMascotaDe?: (duenyo: string) => void;
  /** Desde la campana: a jugar la palabra de hoy de esta liga. */
  irAJugar?: () => void;
};

/** Cada cuánto se repintan las barras para que bajen a la vista. */
const REFRESCO_MS = 20_000;


/**
 * La ficha de tu mascota: cómo está y cómo va.
 *
 * Las barras, la racha, el peso, lo que cuesta cada comida… y la mascota en
 * su sitio, donde se la puede cuidar igual que en el parque: darle de comer a
 * mano, frotarla con la esponja, tirarle la pelota o mimarla. Son los mismos
 * cuidados, no botones que suben una barra.
 *
 * Las barras bajan solas, así que la pantalla se repinta cada veinte segundos
 * aunque nadie toque nada. No se guarda nada al repintar: lo guardado son los
 * números de la última acción, y lo que se enseña se calcula al vuelo.
 */
export function PantallaMascota({
  torneoId,
  duenyo,
  volver,
  irAlParque,
  irALaResidencia,
  irAMascotaDe,
  irAJugar,
}: Props) {
  const {
    torneos,
    miMascota,
    mascotasDe,
    comidaDe,
    adoptarMascota,
    pintarMascota,
    resucitarMascota,
    readoptarMascota,
    jubilarMascota,
    cambiarPorCodigo,
    renombrarMascota,
    ponerAccesorio,
    comprarAccesorio,
    ponerMueble,
    comprarMueble,
    escucharVisitas,
    cargarResumenes,
    jornadas,
    uid,
    puestoDe,
    suerteDe,
    realceDe,
  } = useApp();
  const insets = useSafeAreaInsets();
  const torneo = torneos.find((t) => t.id === torneoId) ?? null;
  const deVisita = Boolean(duenyo && duenyo !== uid);
  const mia = miMascota(torneoId);
  // La de otro, tal cual está guardada, como en el parque: cerrarle los días
  // es cosa de su dueño.
  const mascota = deVisita ? (mascotasDe(torneoId)[duenyo!] ?? null) : mia;
  const nombreDe = (quien: string) => torneo?.perfiles?.[quien]?.nombre ?? 'Alguien';

  // Mi libro de visitas. El de otro no se lee: es suyo.
  const [visitas, setVisitas] = useState<VisitaGuardada[]>([]);
  /* Con el selector de especie abierto para empezar con otra. */
  /*
    Qué cambio de mascota se está haciendo, si es que hay alguno. Los tres
    abren el mismo formulario y se distinguen sólo en el botón y en quién
    paga: 'muerte' cuesta puntos, 'jubilar' sube de nivel y 'codigo' gasta un
    vale. Un solo estado para los tres, que son excluyentes.
  */
  const [relevo, setRelevo] = useState<'muerte' | 'jubilar' | 'codigo' | null>(null);
  /** Con cuál se entró desde la tienda, para que salga ya marcada. */
  const [elegida, setElegida] = useState<Especie | undefined>(undefined);
  const [errorMuerte, setErrorMuerte] = useState<string | null>(null);
  const hayMascota = Boolean(mascota);
  useEffect(() => {
    if (deVisita || !hayMascota) return;
    return escucharVisitas(torneoId, setVisitas);
  }, [deVisita, hayMascota, torneoId, escucharVisitas]);

  // La comida sale de los puntos de todo el historial, que sólo llega con esto.
  useEffect(() => {
    if (torneo) cargarResumenes(torneo.id);
  }, [torneo, cargarResumenes]);

  const [, repintar] = useState(0);
  const [cuidando, setCuidando] = useState(false);
  const [enLaTienda, setEnLaTienda] = useState(false);
  useEffect(() => {
    const t = setInterval(() => repintar((n) => n + 1), REFRESCO_MS);
    return () => clearInterval(t);
  }, []);


  const cabecera = (
    <CabeceraTorneo
      nombre={torneo?.nombre ?? 'Mi mascota'}
      torneoId={torneoId}
      detalle={deVisita ? 'De visita' : 'Mi mascota'}
      volver={volver}
      color={colorDeTorneo(torneoId)}
      derecha={
        <Campana
          torneoId={torneoId}
          /* Ya estamos en la mía: tocar el aviso sólo cierra el panel. */
          irAMiMascota={() => {}}
          irAMascotaDe={(otro) => irAMascotaDe?.(otro)}
          irAJugar={() => irAJugar?.()}
        />
      }
    />
  );

  if (!mascota && deVisita) {
    return (
      <View style={[estilos.pantalla, { paddingTop: insets.top }]}>
        {cabecera}
        <View style={estilos.cuerpo}>
          <Sutil>Esa mascota ya no está en esta liga.</Sutil>
          <Boton titulo="Al parque" variante="secundario" onPress={irAlParque} />
        </View>
      </View>
    );
  }

  if (!mascota) {
    return (
      <View style={[estilos.pantalla, { paddingTop: insets.top }]}>
        {cabecera}
        <Adopcion
          onAdoptar={(especie, nombre, pintura) =>
            adoptarMascota(torneoId, especie, nombre, pintura)
          }
        />
      </View>
    );
  }

  if (relevo) {
    const jubiladas = jubiladasDe(mascota);
    /*
      Los tres relevos, uno al lado del otro. Lo que cambia es el botón, la
      advertencia y quién se queda con el armario; el formulario es el mismo
      y la mascota que entra se elige igual.
    */
    const guion = {
      muerte: {
        titulo: `Empezar con otra · ${COSTE_READOPTAR} pts`,
        nota: `${mascota.nombre} se queda atrás: la nueva empieza de cachorro, sin racha y sin accesorios. La casa se queda.`,
        // Morirse no desbloquea nada: se elige entre lo que ya tenía.
        jubiladas,
        todas: false,
        hacer: () => readoptarMascota,
      },
      jubilar: {
        titulo: 'Jubilarla y quedarme con ésta',
        nota: `${mascota.nombre} se jubila después de un mes bien cuidada. La nueva empieza de cachorro, pero se queda con todo lo que compraste en la tienda.`,
        // Jubilar sube de nivel, así que ya puede elegir del que estrena.
        jubiladas: jubiladas + 1,
        todas: false,
        hacer: () => jubilarMascota,
      },
      codigo: {
        titulo: 'Cambiar con el código',
        nota: `${mascota.nombre} deja sitio a la nueva, que empieza de cachorro y se queda con todo lo de la tienda. El código no sube de nivel.`,
        todas: true,
        jubiladas,
        hacer: () => cambiarPorCodigo,
      },
    }[relevo];

    return (
      <View style={[estilos.pantalla, { paddingTop: insets.top }]}>
        {cabecera}
        <Adopcion
          titulo={guion.titulo}
          nota={guion.nota}
          jubiladas={guion.jubiladas}
          todas={guion.todas}
          inicial={elegida}
          cancelar={() => setRelevo(null)}
          onAdoptar={(especie, nombre, pintura) => {
            setErrorMuerte(null);
            guion
              .hacer()(torneoId, especie, nombre, pintura)
              .then((fallo: string | null) => {
                if (fallo) setErrorMuerte(fallo);
                else setRelevo(null);
              });
          }}
        />
        {errorMuerte && <Texto style={estilos.defuncionError}>{errorMuerte}</Texto>}
      </View>
    );
  }

  // De quién es, para su puesto en la tabla: brilla o se ensucia por él.
  const suDuenyo = deVisita ? duenyo! : (uid ?? '');
  const puesto = puestoDe(torneoId, suDuenyo);
  const estado = estadoAhora(mascota, Date.now(), suerteDe(torneoId, suDuenyo));
  const porElPuesto = fraseDelPuesto(puesto, deVisita ? nombreDe(duenyo!) : null);
  const comida = comidaDe(torneoId);
  const hoy = fechaJuego();
  // Cuenta también lo que le hayan dado otros: comido es comido.
  const comidoHoy = comioEl(mascota, hoy);
  // Si hoy no hay jornada mía, hoy no ha entrado comida: es el enganche entre
  // jugar la palabra y tener algo que darle.
  const jugadaHoy = Boolean(jornadas[torneoId]?.find((d) => d.fecha === hoy)?.resultados?.[uid ?? '']);
  /*
    De visita hace falta tener la tuya, y viva. Sin eso no se le hace nada a
    la de nadie: ni darle de comer, ni bañarla, ni tirarle la pelota. Antes
    sólo se cerraba la bandeja; ahora se cierran las cuatro herramientas, que
    es lo que impide que quien ha dejado morir a la suya se dedique a reventar
    las de los demás gratis.
  */
  const candado = deVisita ? sinMascotaViva(mia, Date.now(), hoy, uid ? suerteDe(torneoId, uid) : undefined) : null;

  return (
    <View style={[estilos.pantalla, { paddingTop: insets.top }]}>
      {cabecera}
      <ScrollView
        // Mientras la cuidas, arrastrar es frotar o lanzar, no desplazar.
        scrollEnabled={!cuidando}
        contentContainerStyle={[estilos.cuerpo, { paddingBottom: insets.bottom + espaciado.lg }]}
      >
        {deVisita ? (
          <Texto style={estilos.nombre}>
            {mascota.nombre} · de {nombreDe(duenyo!)}
          </Texto>
        ) : (
          <Nombre
            nombre={mascota.nombre}
            renombrar={(nuevo) => renombrarMascota(torneoId, nuevo)}
          />
        )}
        <Sutil>
          {NOMBRE_ESPECIE[mascota.especie]} · {edadEnTexto(mascota, Date.now())}
        </Sutil>

        <CasaMascota
          torneoId={torneoId}
          mascota={mascota}
          estado={estado}
          comida={comida}
          cuidando={cuidando}
          setCuidando={setCuidando}
          duenyo={deVisita ? duenyo : null}
          bloqueo={candado}
          zona={puesto.zona}
        />
        {!estado.muerta && beneficiosEnTexto(mascota.casa).length > 0 && (
          <Texto style={estilos.beneficios}>{beneficiosEnTexto(mascota.casa).join(' · ')}</Texto>
        )}

        {!deVisita && !estado.muerta && puedePintarse(mascota) && (
          <Pintado
            especie={mascota.especie}
            actuales={normalizarColores(mascota.colores)}
            hechura={hechuraDe(estado.peso, estado.flaca)}
            edad={edadDe(mascota, Date.now())}
            pintar={(pintura) => pintarMascota(torneoId, pintura)}
          />
        )}

        {/*
          Lo que le han hecho otros, antes que lo que le pasa sola: el veneno
          primero, que es lo que tiene reloj, y los pelotazos después.
        */}
        {!estado.muerta && estado.envenenada && (
          <Veneno
            mascota={mascota}
            estado={estado}
            nombre={mascota.nombre}
            deVisita={deVisita}
          />
        )}
        {!estado.muerta && estado.flaca && (
          <Flacura mascota={mascota} nombre={mascota.nombre} deVisita={deVisita} />
        )}

        {estado.agonia && <Agonia estado={estado} nombre={mascota.nombre} />}
        {estado.muerta && (
          <Defuncion
            nombre={mascota.nombre}
            puntos={comida}
            deVisita={deVisita}
            error={errorMuerte}
            resucitar={() => {
              setErrorMuerte(null);
              resucitarMascota(torneoId).then((fallo) => setErrorMuerte(fallo));
            }}
            cambiar={() => {
              setErrorMuerte(null);
              setElegida(undefined);
              setRelevo('muerte');
            }}
          />
        )}

        {!estado.muerta && <Comentario estado={estado} nombre={mascota.nombre} />}
        {porElPuesto && (
          <Texto
            style={[
              estilos.porElPuesto,
              animoDelPuesto(puesto.zona) === 'arriba' && estilos.porElPuestoArriba,
            ]}
          >
            {porElPuesto}
          </Texto>
        )}

        <Tarjeta>
          <Barra nombre="Hambre" valor={estado.hambre} />
          <Barra nombre="Limpieza" valor={estado.limpieza} />
          <Barra nombre="Felicidad" valor={estado.felicidad} />
          <Barra nombre="Salud" valor={estado.salud} />
        </Tarjeta>

        <View style={estilos.botones}>
          {/* A un cadáver no se le da de comer ni se le compran cosas. */}
          {!estado.muerta && (
            <Boton
              titulo={cuidando ? 'Ya está' : 'Cuidarla'}
              variante={cuidando ? 'secundario' : 'principal'}
              onPress={() => setCuidando(!cuidando)}
              estilo={[estilos.boton, estilos.botonTrio]}
            />
          )}
          {!deVisita && !estado.muerta && (
            <BotonTienda
              puntos={comida}
              onPress={() => {
                setCuidando(false);
                setEnLaTienda(true);
              }}
              estilo={estilos.boton}
            />
          )}
          <Boton
            titulo="Al parque"
            variante="secundario"
            onPress={irAlParque}
            estilo={[estilos.boton, estilos.botonTrio]}
          />
          <Boton
            titulo="A la residencia"
            variante="secundario"
            onPress={irALaResidencia}
            estilo={[estilos.boton, estilos.botonTrio]}
          />
        </View>

        <Tarjeta>
          <Fila
            etiqueta="Hoy ha comido"
            valor={`${comidoHoy}/${NECESIDAD_DIARIA}`}
            flojo={comidoHoy < NECESIDAD_DIARIA}
          />
          {!deVisita && <Fila etiqueta="Comida" valor={`${comida}`} />}
          <Fila etiqueta="Tamaño" valor={tallaDe(crecimientoDe(mascota))} />
          <Fila etiqueta="Peso" valor={comoVaDePeso(estado.peso)} />
          <Fila
            etiqueta="Estilo"
            valor={
              estado.muerta
                ? `${estiloDe(mascota.accesorios)}`
                : `${estiloDe(mascota.accesorios)} · ${NOMBRE_SITUACION[situacionDe(realceDe(torneoId, suDuenyo))]}`
            }
          />
        </Tarjeta>

        {/*
          De visita, lo que importa de la comida es la tuya: es la que gastas.
        */}
        {deVisita && (
          <Tarjeta>
            {candado ? (
              <Sutil>{candado}</Sutil>
            ) : (
              <>
                <Fila etiqueta="Tu comida en esta liga" valor={`${comida}`} flojo={comida === 0} />
                <Sutil>
                  Lo que le des a {mascota.nombre} sale de tu despensa, y la manzana
                  envenenada cuesta {COSTE_VENENO}.
                </Sutil>
              </>
            )}
          </Tarjeta>
        )}

        {/* La tienda cierra mientras está muerta: no se le compran accesorios. */}
        {!deVisita && !estado.muerta && (
          <TiendaAccesorios
            visible={enLaTienda}
            cerrar={() => setEnLaTienda(false)}
            especie={mascota.especie}
            hechura={hechuraDe(estado.peso, estado.flaca)}
            edad={edadDe(mascota, Date.now())}
            pintura={normalizarColores(mascota.colores)}
            puntos={comida}
            puestos={normalizarAccesorios(mascota.accesorios)}
            comprados={desbloqueadosDe(mascota)}
            poner={(ranura, id) => ponerAccesorio(torneoId, ranura, id)}
            comprar={(id) => comprarAccesorio(torneoId, id)}
            casa={{
              tam: tamanoDe(mascota, Date.now()),
              puestos: normalizarCasa(mascota.casa),
              comprados: mueblesDe(mascota),
              poner: (ranura, id) => ponerMueble(torneoId, ranura, id),
              comprar: (id) => comprarMueble(torneoId, id),
            }}
            mascotas={{
              jubiladas: jubiladasDe(mascota),
              diasParaJubilar: diasParaJubilar(mascota, Date.now()),
              impedimento: impedimentoParaJubilar(mascota, Date.now(), hoy, suerteDe(torneoId, suDuenyo)),
              cambiosLibres: cambiosLibresDe(mascota),
              elegir: (especie, con) => {
                setElegida(especie);
                setRelevo(con);
              },
            }}
          />
        )}

        {!deVisita && <Visitas visitas={visitas} hoy={hoy} nombreDe={nombreDe} />}

        {!deVisita && !jugadaHoy && (
          <Tarjeta>
            <Texto style={estilos.llamada}>
              Juega la palabra de hoy o La diaria para conseguir comida.
            </Texto>
          </Tarjeta>
        )}

        {!deVisita && (
          <Tarjeta>
            <Rotulo>La despensa</Rotulo>
            {(['manzana', 'galleta', 'tarta'] as const).map((cual) => (
              <Fila
                key={cual}
                etiqueta={`${COMIDAS[cual].emoji}  ${COMIDAS[cual].nombre}`}
                valor={`${COMIDAS[cual].coste} de comida`}
              />
            ))}
            {/*
              Y la cuarta, al lado de la manzana de la que es gemela mala. Se
              vende en la despensa como las otras tres, pero no se le da a la
              tuya: se le da a la de otro, y por eso cuesta lo que cuestan ocho
              bocados.
            */}
            <View style={estilos.fila}>
              <View style={estilos.filaConIcono}>
                <ManzanaEnvenenada lado={22} />
                <Texto style={estilos.filaEtiqueta}>Manzana envenenada</Texto>
              </View>
              <Texto style={estilos.filaValor}>{COSTE_VENENO} pts</Texto>
            </View>
            <Sutil>
              La envenenada sólo se le puede dar a la mascota de otro. Le pega{' '}
              {VENENO_GOLPES} bajadas de salud repartidas de 8 a 22, y con la salud
              a cero le quedan dos horas en vez de un día. Su dueña lo pelea a
              manzanas, que contra el veneno levantan {SALUD_POR_MANZANA_CON_VENENO}.
            </Sutil>
          </Tarjeta>
        )}

        {!deVisita && (
          <Sutil>
            Cada punto de la jornada es una comida, y La diaria da hasta 5 más para todas tus
            mascotas. Necesita {NECESIDAD_DIARIA} al día para estar sana y seguir creciendo. Se
            guardan hasta {TOPE_DESPENSA} de un día para otro. Bañarla, jugar con ella y mimarla
            no cuestan nada.
          </Sutil>
        )}
      </ScrollView>
    </View>
  );
}

/**
 * Quién ha venido a cuidarla, de lo más nuevo a lo más viejo, y quién le ha
 * dado de comer hoy: para enterarse de que alguien te la está cebando, o de
 * quién la sacó de un apuro.
 */
function Visitas({
  visitas,
  hoy,
  nombreDe,
}: {
  visitas: VisitaGuardada[];
  hoy: string;
  nombreDe: (uid: string) => string;
}) {
  const ahora = Date.now();
  const hoyComio = comidasDeHoy(visitas, hoy);
  return (
    <Tarjeta>
      <Rotulo>Visitas</Rotulo>
      {visitas.length === 0 ? (
        <Sutil>Todavía no ha venido nadie a verla.</Sutil>
      ) : (
        <>
          {hoyComio.length > 0 && (
            <Texto style={estilos.resumen}>
              Hoy le han dado de comer:{' '}
              {hoyComio.map((c) => `${nombreDe(c.quien)} ${c.veces}`).join(', ')}
            </Texto>
          )}
          {ultimasVisitas(visitas).map((v) => (
            <View key={v.id} style={estilos.fila}>
              <Texto style={estilos.visitaQue} numberOfLines={1}>
                {fraseDeVisita(v, nombreDe(v.quien))}
              </Texto>
              <Texto style={estilos.visitaCuando}>{cuandoFue(v.cuando, ahora)}</Texto>
            </View>
          ))}
        </>
      )}
    </Tarjeta>
  );
}

/** Su nombre. Tocándolo se cambia. */
function Nombre({
  nombre,
  renombrar,
}: {
  nombre: string;
  renombrar: (nuevo: string) => void;
}) {
  const [nuevo, setNuevo] = useState<string | null>(null);

  if (nuevo === null) {
    return (
      <Pressable
        onPress={() => setNuevo(nombre)}
        accessibilityRole="button"
        accessibilityLabel={`${nombre}. Cambiar nombre`}
        style={estilos.nombreFila}
      >
        <Texto style={estilos.nombre}>{nombre}</Texto>
        <Texto style={estilos.lapiz}>✎</Texto>
      </Pressable>
    );
  }

  const listo = nuevo.trim().length > 0;
  const guardar = () => {
    if (!listo) return;
    renombrar(nuevo);
    setNuevo(null);
  };
  return (
    <View style={estilos.renombrar}>
      <TextInput
        value={nuevo}
        onChangeText={setNuevo}
        onSubmitEditing={guardar}
        maxLength={LARGO_NOMBRE}
        autoFocus
        selectTextOnFocus
        placeholder={nombre}
        placeholderTextColor={colores.textoTenue}
        style={estilos.campo}
        accessibilityLabel="Nuevo nombre"
      />
      <View style={estilos.botones}>
        <Boton
          titulo="Guardar"
          onPress={guardar}
          deshabilitado={!listo}
          estilo={estilos.boton}
        />
        <Boton
          titulo="Cancelar"
          variante="secundario"
          onPress={() => setNuevo(null)}
          estilo={estilos.boton}
        />
      </View>
    </View>
  );
}

function comoVaDePeso(peso: number): string {
  const diferencia = peso - PESO_NORMAL;
  if (diferencia > 20) return 'se está poniendo gordita';
  if (diferencia > 8) return 'un poco rellenita';
  if (diferencia < -20) return 'muy flaca';
  if (diferencia < -8) return 'algo delgada';
  return 'en su peso';
}

/** Lo que hay que arreglar, dicho en una frase. */
function Comentario({ estado, nombre }: { estado: Estado; nombre: string }) {
  const frase = estado.enferma
    ? `${nombre} está enferma. Una manzana la cura.`
    : estado.hambre < 25
      ? `${nombre} tiene hambre.`
      : estado.limpieza < 25
        ? `${nombre} está hecha un asco.`
        : estado.felicidad < 25
          ? `${nombre} se aburre.`
          : null;
  if (!frase) return null;
  return <Texto style={estilos.comentario}>{frase}</Texto>;
}

function colorDeBarra(valor: number): string {
  if (valor < 25) return colores.peligro;
  if (valor < 55) return colores.presente;
  return colores.correcta;
}

function Barra({ nombre, valor }: { nombre: string; valor: number }) {
  return (
    <View style={estilos.barraFila}>
      <Texto style={estilos.barraNombre}>{nombre}</Texto>
      <View style={estilos.carril}>
        <View
          style={[
            estilos.relleno,
            { width: `${Math.round(valor)}%`, backgroundColor: colorDeBarra(valor) },
          ]}
        />
      </View>
      <Texto style={estilos.barraCifra}>{Math.round(valor)}</Texto>
    </View>
  );
}

function Fila({
  etiqueta,
  valor,
  flojo,
}: {
  etiqueta: string;
  valor: string;
  /** En rojo, para lo que hay que arreglar hoy. */
  flojo?: boolean;
}) {
  return (
    <View style={estilos.fila}>
      <Texto style={estilos.filaEtiqueta}>{etiqueta}</Texto>
      <Texto style={[estilos.filaValor, flojo && estilos.filaFloja]}>{valor}</Texto>
    </View>
  );
}

/**
 * Pintar una vez una mascota de antes de que hubiera colores.
 *
 * Las nuevas los eligen al adoptarlas; éstas no tuvieron ocasión, así que se
 * les da una, gratis. En cuanto se guardan, quedan fijos y esto desaparece.
 */
function Pintado({
  especie,
  actuales,
  hechura,
  edad,
  pintar,
}: {
  especie: Especie;
  actuales: ColoresMascota | null;
  hechura: Hechura;
  edad: Edad;
  pintar: (pintura: ColoresMascota) => Promise<string | null>;
}) {
  const [abierto, setAbierto] = useState(false);
  const [pintura, setPintura] = useState<ColoresMascota>(() => actuales ?? coloresClasicos(especie));
  const [guardando, setGuardando] = useState(false);
  const [fallo, setFallo] = useState<string | null>(null);

  const guardar = async () => {
    setGuardando(true);
    setFallo(null);
    const motivo = await pintar(pintura);
    setGuardando(false);
    if (motivo) setFallo(motivo);
    else setAbierto(false);
  };

  return (
    <>
      <Boton titulo="🎨 Elegir sus colores" variante="secundario" onPress={() => setAbierto(true)} />
      <Modal
        visible={abierto}
        transparent
        animationType="fade"
        onRequestClose={() => setAbierto(false)}
      >
        <View style={estilos.velo}>
          <ScrollView
            style={estilos.lienzo}
            contentContainerStyle={estilos.lienzoDentro}
            keyboardShouldPersistTaps="handled"
          >
            <Texto style={estilos.tituloLienzo}>Sus colores</Texto>
            <SelectorColores
              especie={especie}
              hechura={hechura}
              edad={edad}
              valor={pintura}
              onCambio={setPintura}
            />
            {fallo && <Texto style={estilos.aviso}>{fallo}</Texto>}
            <Sutil>Sólo se pintan una vez.</Sutil>
            <View style={estilos.botones}>
              <Boton
                titulo="Cancelar"
                variante="secundario"
                onPress={() => setAbierto(false)}
                estilo={estilos.boton}
              />
              <Boton titulo="Guardar" onPress={guardar} cargando={guardando} estilo={estilos.boton} />
            </View>
          </ScrollView>
        </View>
      </Modal>
    </>
  );
}

/** Elegir especie y ponerle nombre. Sólo la primera vez, y por liga. */
/**
 * El aviso de que se está muriendo.
 *
 * Con las horas contadas cuando ya está a cero, porque "está muy malita" no
 * mueve a nadie y "le quedan nueve horas" sí. Lo ve su dueño aquí y la liga
 * entera en el parque: de eso va, de que alguien llegue a tiempo.
 */
function Agonia({ estado, nombre }: { estado: Estado; nombre: string }) {
  const horas = estado.horasParaMorir;
  /*
    Débil y cayendo no es lo mismo que débil y remontando. Decirle que la
    bañe a una que ya está limpia es el típico aviso que la gente aprende a
    ignorar, así que el consejo sale de si de verdad está empeorando.
  */
  const cayendo = empeora(estado);
  return (
    <View style={estilos.agonia}>
      <Texto style={estilos.agoniaTitulo}>
        {horas !== null ? `${nombre} se muere` : `${nombre} está muy débil`}
      </Texto>
      <Texto style={estilos.agoniaTexto}>
        {horas !== null
          ? horas < 1
            ? 'Le queda menos de una hora. Atiéndela ya: comida, baño y un rato de juego.'
            : `Le quedan ${Math.floor(horas)} h. Si no sale del rojo antes, se muere.`
          : cayendo
            ? 'La salud se le está cayendo. Dale de comer, báñala y juega con ella: hasta que las tres barras no salgan del rojo, seguirá bajando.'
            : 'La salud está por los suelos, pero ya no baja. Sigue cuidándola y subirá sola; una manzana la arregla de golpe.'}
      </Texto>
    </View>
  );
}

/**
 * El aviso de que la han envenenado.
 *
 * Con las horas que le quedan de veneno y lo que hay que hacer, porque de eso
 * va: no hay botón que lo quite, hay un día de estar pendiente. Contra el
 * veneno la manzana levanta cuatro veces lo normal, así que la cuenta sale:
 * unas cinco bien repartidas a lo largo del día.
 */
function Veneno({
  mascota,
  estado,
  nombre,
  deVisita,
}: {
  mascota: Mascota;
  estado: Estado;
  nombre: string;
  deVisita: boolean;
}) {
  const horas = horasDeVeneno(mascota, Date.now());
  return (
    <View style={estilos.veneno}>
      <View style={estilos.venenoCabeza}>
        <ManzanaEnvenenada lado={26} />
        <Texto style={estilos.venenoTitulo}>
          {nombre} está envenenada · {horas} h
        </Texto>
      </View>
      {estado.horasParaMorir !== null ? (
        <Texto style={estilos.venenoUrgente}>
          Con la salud a cero y veneno en el cuerpo no hay un día, hay dos horas:{' '}
          {estado.horasParaMorir < 1
            ? 'le queda menos de una.'
            : `le queda ${Math.floor(estado.horasParaMorir) || 1}.`}
        </Texto>
      ) : (
        <Texto style={estilos.venenoTexto}>
          {deVisita
            ? `Le baja la salud cada hora de 8 a 22, hasta que se le pase. De noche la deja en paz. Una manzana le levanta ${SALUD_POR_MANZANA_CON_VENENO}.`
            : `Le baja la salud cada hora de 8 a 22 —de noche la deja en paz—. Contra el veneno la manzana levanta ${SALUD_POR_MANZANA_CON_VENENO} en vez de ${SALUD_POR_MANZANA}: con unas cinco repartidas por el día lo aguanta.`}
        </Texto>
      )}
    </View>
  );
}

/**
 * El aviso de que la están moliendo a pelotazos.
 *
 * Dice cuántos lleva encima y cuántos bocados cuesta quitárselos, que es lo
 * único que se puede hacer: la flacura no se va sola.
 */
function Flacura({
  mascota,
  nombre,
  deVisita,
}: {
  mascota: Mascota;
  nombre: string;
  deVisita: boolean;
}) {
  const bocados = bocadosParaQuitarla(mascota);
  return (
    <View style={estilos.flacura}>
      <Texto style={estilos.flacuraTitulo}>
        🎾 {nombre} está flaca · {pelotazosDe(mascota)} pelotazos
      </Texto>
      <Texto style={estilos.flacuraTexto}>
        {deVisita
          ? 'De tantos pelotazos se ha quedado en los huesos: el hambre y el desgaste le van al doble hasta que su dueño la alimente.'
          : `Le han tirado la pelota hasta dejarla en los huesos: el hambre y el desgaste le van al doble. ${
              bocados === 1 ? 'Un bocado se lo quita.' : `${bocados} bocados se lo quitan.`
            }`}
      </Texto>
    </View>
  );
}

/**
 * Lo que se ve cuando ya no hay nada que hacer.
 *
 * No se la borra ni se la esconde: el cadáver se queda en su casa y en el
 * parque, a la vista de todos. Lo único que se puede hacer es pagar.
 */
function Defuncion({
  nombre,
  puntos,
  deVisita,
  error,
  resucitar,
  cambiar,
}: {
  nombre: string;
  puntos: number;
  deVisita: boolean;
  error: string | null;
  resucitar: () => void;
  cambiar: () => void;
}) {
  if (deVisita) {
    return (
      <View style={estilos.defuncion}>
        <Texto style={estilos.defuncionTitulo}>{nombre} ha muerto</Texto>
        <Sutil>Ya no se la puede cuidar. Es cosa de su dueño volver a empezar.</Sutil>
      </View>
    );
  }

  const faltaResucitar = impedimentoParaRevivir(COSTE_RESUCITAR, puntos);
  const faltaCambiar = impedimentoParaRevivir(COSTE_READOPTAR, puntos);

  return (
    <View style={estilos.defuncion}>
      <Texto style={estilos.defuncionTitulo}>{nombre} ha muerto</Texto>
      <Texto style={estilos.defuncionTexto}>
        Se queda ahí hasta que decidas. Tienes {puntos} {puntos === 1 ? 'punto' : 'puntos'} en
        la despensa.
      </Texto>

      <Boton
        titulo={
          faltaResucitar
            ? `Resucitarla · ${COSTE_RESUCITAR} pts · ${faltaResucitar}`
            : `Resucitarla · ${COSTE_RESUCITAR} pts`
        }
        onPress={resucitar}
        deshabilitado={Boolean(faltaResucitar)}
      />
      <Sutil>
        Vuelve siendo ella, pero de cachorro: pierde el tamaño, la racha y todos los
        accesorios. La casa se queda como está.
      </Sutil>

      <Boton
        titulo={
          faltaCambiar
            ? `Empezar con otra · ${COSTE_READOPTAR} pts · ${faltaCambiar}`
            : `Empezar con otra · ${COSTE_READOPTAR} pts`
        }
        variante="secundario"
        onPress={cambiar}
        deshabilitado={Boolean(faltaCambiar)}
      />
      <Sutil>Eliges especie, colores y nombre, y empieza todo de cero. La casa se queda.</Sutil>

      {error && <Texto style={estilos.defuncionError}>{error}</Texto>}
    </View>
  );
}

const estilos = StyleSheet.create({
  /*
    Verde tóxico, que es el de la propia manzana: el veneno no es el mismo
    aviso que la agonía y no puede parecerlo. Uno lo ha puesto alguien y se le
    puede plantar cara; la otra es lo que pasa cuando ya no se la plantaste.
  */
  veneno: {
    gap: 4,
    backgroundColor: 'rgba(22,42,12,0.55)',
    borderColor: '#7FB23F',
    borderWidth: 1,
    borderRadius: radio.tarjeta,
    padding: espaciado.md,
  },
  venenoCabeza: { flexDirection: 'row', alignItems: 'center', gap: espaciado.sm },
  venenoTitulo: {
    flexShrink: 1,
    color: '#A8D66A',
    fontFamily: fuentes.titularNegro,
    fontSize: escala.medio,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  venenoTexto: { color: colores.textoSuave, fontSize: escala.pequeno, lineHeight: 19 },
  venenoUrgente: {
    color: colores.peligro,
    fontFamily: fuentes.cuerpoFuerte,
    fontSize: escala.pequeno,
    lineHeight: 19,
  },

  /* Y la flacura, en el ámbar de lo que va a peor pero todavía no es grave. */
  flacura: {
    gap: 4,
    backgroundColor: 'rgba(60,44,6,0.45)',
    borderColor: colores.presente,
    borderWidth: 1,
    borderRadius: radio.tarjeta,
    padding: espaciado.md,
  },
  flacuraTitulo: {
    color: colores.presente,
    fontFamily: fuentes.titularNegro,
    fontSize: escala.medio,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  flacuraTexto: { color: colores.textoSuave, fontSize: escala.pequeno, lineHeight: 19 },

  /* Una fila de la despensa con dibujo en vez de emoji. */
  filaConIcono: { flexDirection: 'row', alignItems: 'center', gap: espaciado.sm },

  /* Rojo de alarma: todavía se puede hacer algo, y hay que hacerlo ya. */
  agonia: {
    gap: 4,
    backgroundColor: 'rgba(60,10,6,0.55)',
    borderColor: colores.peligro,
    borderWidth: 1,
    borderRadius: radio.tarjeta,
    padding: espaciado.md,
  },
  agoniaTitulo: {
    color: colores.peligro,
    fontFamily: fuentes.titularNegro,
    fontSize: escala.medio,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  agoniaTexto: {
    color: colores.texto,
    fontFamily: fuentes.cuerpo,
    fontSize: escala.pequeno,
  },
  /* Verde podrido, como el cartel del parque: ya no hay alarma, hay factura. */
  defuncion: {
    gap: espaciado.sm,
    backgroundColor: 'rgba(22,30,14,0.75)',
    borderColor: '#4A5C31',
    borderWidth: 1,
    borderRadius: radio.tarjeta,
    padding: espaciado.md,
  },
  defuncionTitulo: {
    color: '#9FB07A',
    fontFamily: fuentes.titularNegro,
    fontSize: escala.grande,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  defuncionTexto: {
    color: colores.texto,
    fontFamily: fuentes.cuerpo,
    fontSize: escala.pequeno,
  },
  defuncionError: {
    color: colores.peligro,
    fontFamily: fuentes.cuerpo,
    fontSize: escala.pequeno,
  },
  pantalla: { flex: 1, backgroundColor: colores.fondo },
  cuerpo: { padding: espaciado.md, gap: espaciado.md },
  nombre: {
    fontFamily: fuentes.titular,
    fontSize: escala.titulo,
    color: colores.texto,
    textAlign: 'center',
  },
  nombreFila: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: espaciado.sm,
  },
  lapiz: { color: colores.textoTenue, fontSize: escala.pequeno },
  renombrar: { gap: espaciado.sm },
  escenario: { alignItems: 'center', justifyContent: 'center', paddingVertical: espaciado.sm },
  comentario: { color: colores.presente, textAlign: 'center' },
  beneficios: { color: colores.escudo, textAlign: 'center', fontSize: 12 },
  porElPuesto: { color: colores.textoSuave, textAlign: 'center', fontSize: 13 },
  porElPuestoArriba: { color: colores.oro },
  aviso: { color: colores.peligro, textAlign: 'center' },
  botones: { flexDirection: 'row', gap: espaciado.sm },
  boton: { flex: 1 },
  // Tres en fila: menos aire a los lados para que quepan en un móvil.
  botonTrio: { paddingHorizontal: espaciado.sm },

  barraFila: { flexDirection: 'row', alignItems: 'center', gap: espaciado.sm, paddingVertical: 4 },
  barraNombre: { color: colores.textoSuave, width: 78, fontSize: escala.pequeno },
  carril: {
    flex: 1,
    height: 8,
    borderRadius: 4,
    backgroundColor: colores.elevado,
    overflow: 'hidden',
  },
  relleno: { height: 8, borderRadius: 4 },
  barraCifra: { color: colores.textoSuave, width: 28, textAlign: 'right', fontSize: escala.pequeno },

  fila: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5 },
  filaEtiqueta: { color: colores.textoSuave },
  filaFloja: { color: colores.penalizacion },
  llamada: {
    color: colores.acento,
    fontFamily: fuentes.cuerpoFuerte,
    fontSize: escala.pequeno,
    textAlign: 'center',
  },
  filaValor: { color: colores.texto },
  resumen: { color: colores.texto, paddingVertical: 4 },
  visitaQue: { color: colores.texto, flex: 1 },
  visitaCuando: { color: colores.textoSuave, marginLeft: espaciado.sm },

  velo: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    padding: espaciado.md,
  },
  lienzo: {
    flexGrow: 0,
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    backgroundColor: colores.superficie,
    borderRadius: radio.lg,
    borderWidth: 1,
    borderColor: colores.borde,
  },
  lienzoDentro: { padding: espaciado.lg, gap: espaciado.md },
  tituloLienzo: {
    color: colores.texto,
    fontFamily: fuentes.titularNegro,
    fontSize: escala.grande,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  corral: { flexDirection: 'row', flexWrap: 'wrap', gap: espaciado.sm, justifyContent: 'center' },
  jaula: {
    alignItems: 'center',
    padding: espaciado.sm,
    borderRadius: radio.md,
    borderWidth: 2,
    borderColor: colores.borde,
    backgroundColor: colores.superficie,
  },
  jaulaElegida: { borderColor: colores.acento, backgroundColor: colores.elevado },
  nombreEspecie: { color: colores.textoSuave, fontSize: escala.pequeno },
  campo: {
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: radio.md,
    backgroundColor: colores.superficie,
    color: colores.texto,
    paddingHorizontal: espaciado.md,
    paddingVertical: espaciado.sm,
    fontFamily: fuentes.cuerpo,
    fontSize: escala.normal,
  },
});
