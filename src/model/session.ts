import {
  type BotReadyData,
  PipecatClient,
  type RTVIEventCallbacks,
  type Tracks,
  type Transport,
  type TransportState,
} from '@pipecat-ai/client-js';
import type {
  MediaDeviceInfo,
  MediaStreamTrack,
} from '@daily-co/react-native-webrtc';
import { DailyMediaManager } from '@pipecat-ai/react-native-daily-media-manager';
import { RNDailyTransport } from '@pipecat-ai/react-native-daily-transport';
import { RNSmallWebRTCTransport } from '@pipecat-ai/react-native-small-webrtc-transport';

import {
  addBotOutput,
  addUserInput,
  type Conversation,
  emptyConversation,
  endBotMessage,
  markBotStoppedSpeaking,
  type TextMode,
} from './conversation';
import {
  type BotEndpoint,
  type BotTarget,
  chooseTransport,
  startRequestData,
  startUrl,
  type TransportKind,
} from './endpoint';
import { addEvent, emptyEventLog, type EventLog } from './eventLog';
import { addMetrics, emptyMetrics, type SessionMetrics } from './metrics';
import {
  loadRecentBots,
  saveRecentBots,
  withoutRecentBot,
  withRecentBot,
} from './recentBots';
import { fetchBotTransports } from './status';
import { Store } from './store';

/**
 * How a bot is opened: `connect` uses the transport the target names or the
 * only one supported, and asks otherwise; `pick` always asks.
 */
export type OpenMode = 'connect' | 'pick';

/** A bot whose transport the user picks, from those it and the app support. */
export type TransportChoice = {
  url: string;
  options: TransportKind[];
  /** The transport last used with this bot, if it is one of the options. */
  lastUsed?: TransportKind;
};

export type SessionState = {
  recent: BotEndpoint[];
  /** The URL whose `/status` is being read, before connecting. */
  checking?: string;
  /** Set when the transport can't be chosen without the user. */
  choice?: TransportChoice;
  endpoint?: BotEndpoint;
  inSession: boolean;
  transportState: TransportState;
  botReady?: BotReadyData;
  error?: string;

  micEnabled: boolean;
  camEnabled: boolean;
  tracks?: Tracks;
  botSpeaking: boolean;
  userLevel: number;
  botLevel: number;
  /** Where the bot's audio can play, such as the speaker or a headset. */
  audioDevices: MediaDeviceInfo[];
  selectedAudio?: string;

  textMode: TextMode;
  conversation: Conversation;
  metrics: SessionMetrics;
  events: EventLog;
};

const initialState: SessionState = {
  recent: [],
  inSession: false,
  transportState: 'disconnected',
  micEnabled: true,
  camEnabled: false,
  botSpeaking: false,
  userLevel: 0,
  botLevel: 0,
  audioDevices: [],
  textMode: 'karaoke',
  conversation: emptyConversation,
  metrics: emptyMetrics,
  events: emptyEventLog,
};

// client-js types media with the browser's classes, and the transports and
// the screens with react-native-webrtc's, which are the objects at runtime.
// The types are converted where they meet: the transports given to the client,
// and the tracks read from it.

function createTransport(kind: TransportKind): Transport {
  const transport =
    kind === 'daily'
      ? new RNDailyTransport()
      : new RNSmallWebRTCTransport({ mediaManager: new DailyMediaManager() });
  return transport as unknown as Transport;
}

function nativeTrack(
  track: globalThis.MediaStreamTrack | undefined
): MediaStreamTrack | undefined {
  return track as unknown as MediaStreamTrack | undefined;
}

/**
 * The session with a bot: owns the `PipecatClient`, and turns its callbacks
 * into the state the screens show.
 */
export class Session {
  readonly store = new Store<SessionState>(initialState);

  private client?: PipecatClient;
  /** Tells the current client's callbacks from those of a client already left. */
  private generation = 0;
  /** The last spoken status logged for each segment, so progress updates log only once. */
  private loggedStatus = new Map<number, string | undefined>();
  /** Tells the latest `open` from one the user has since replaced or cancelled. */
  private opening = 0;

  constructor() {
    loadRecentBots().then((recent) => this.store.set({ recent }));
  }

  /**
   * The bot's video, when it sends some. SmallWebRTC always has a bot video
   * track, so the bot's capabilities (RTVI 2.2.0+) decide; without them, only
   * Daily's track means the bot sends video.
   */
  static botVideo(state: SessionState) {
    const track = state.tracks?.bot?.video;
    const sendsVideo =
      state.botReady?.capabilities?.video_out ??
      state.endpoint?.transport === 'daily';
    return track && sendsVideo ? nativeTrack(track) : undefined;
  }

  static localVideo(state: SessionState) {
    return state.camEnabled
      ? nativeTrack(state.tracks?.local.video)
      : undefined;
  }

  /**
   * Connects to the bot at `target.url` with a transport it supports, read
   * from its runner's `/status`: the one the target names (from a link or a
   * recent bot), or the only one. Otherwise, or in `pick` mode, the user
   * picks from `choice`, with the one last used with this bot marked.
   */
  async open(target: BotTarget, mode: OpenMode = 'connect'): Promise<void> {
    const { url } = target;
    if (!startUrl(url)) {
      this.store.set({ error: `${url} isn't a bot URL.` });
      return;
    }
    const attempt = ++this.opening;
    this.store.set({ checking: url, choice: undefined, error: undefined });
    const transports = await fetchBotTransports(url);
    if (attempt !== this.opening) return;
    this.store.set({ checking: undefined });

    const { supported } = transports;
    if (supported.length === 0) {
      const offered = transports.known ? transports.offered.join(', ') : '';
      this.store.set({
        error: offered
          ? `This bot runs with ${offered}, which the app doesn't support.`
          : "This bot's runner lists no transports.",
      });
      return;
    }
    const lastUsed = this.store
      .get()
      .recent.find((bot) => bot.url === url)?.transport;
    const transport =
      mode === 'pick'
        ? undefined
        : chooseTransport(supported, target.transport);
    if (transport) {
      this.connect({ url, transport });
    } else {
      this.store.set({
        choice: {
          url,
          options: supported,
          lastUsed:
            lastUsed && supported.includes(lastUsed) ? lastUsed : undefined,
        },
      });
    }
  }

  /** Connects to the bot in `choice` with the transport the user picked. */
  choose(transport: TransportKind): void {
    const choice = this.store.get().choice;
    if (!choice) return;
    this.store.set({ choice: undefined });
    this.connect({ url: choice.url, transport });
  }

  /** Stops an `open` that is reading `/status` or waiting for the user's pick. */
  cancelOpen(): void {
    this.opening++;
    this.store.set({ checking: undefined, choice: undefined });
  }

  connect(endpoint: BotEndpoint): void {
    this.leave();
    const endpointUrl = startUrl(endpoint.url);
    if (!endpointUrl) {
      this.store.set({ error: `${endpoint.url} isn't a bot URL.` });
      return;
    }
    const recent = withRecentBot(this.store.get().recent, endpoint);
    saveRecentBots(recent);

    const session = ++this.generation;
    this.loggedStatus.clear();
    const client = new PipecatClient({
      transport: createTransport(endpoint.transport),
      enableMic: true,
      enableCam: false,
      callbacks: this.callbacks(session),
    });
    this.client = client;
    this.store.set({
      ...initialState,
      recent,
      textMode: this.store.get().textMode,
      endpoint,
      inSession: true,
      events: addEvent(emptyEventLog, 'startBot', endpointUrl),
    });

    client
      .startBotAndConnect({
        endpoint: endpointUrl,
        requestData: startRequestData(endpoint.transport),
      })
      .then(() => {
        if (this.isCurrent(session)) this.useLoudspeaker();
      })
      .catch((error: unknown) => {
        if (!this.isCurrent(session)) return;
        const message = errorMessage(error);
        this.store.set((state) => ({
          error: message,
          events: addEvent(state.events, 'error', message),
        }));
      });
  }

  leave(): void {
    const client = this.client;
    if (!client) return;
    this.client = undefined;
    this.generation++;
    this.store.set({ inSession: false, botSpeaking: false });
    client.disconnect().catch(() => {});
  }

  forget(endpoint: BotEndpoint): void {
    const recent = withoutRecentBot(this.store.get().recent, endpoint);
    this.store.set({ recent });
    saveRecentBots(recent);
  }

  setError(error: string | undefined): void {
    this.store.set({ error });
  }

  setTextMode(textMode: TextMode): void {
    this.store.set({ textMode });
  }

  setEventsPaused(paused: boolean): void {
    this.store.set((state) => ({ events: { ...state.events, paused } }));
  }

  clearEvents(): void {
    this.store.set((state) => ({ events: { ...state.events, events: [] } }));
  }

  toggleMic(): void {
    const enable = !this.store.get().micEnabled;
    this.store.set({ micEnabled: enable });
    this.client?.enableMic(enable);
  }

  toggleCamera(): void {
    const enable = !this.store.get().camEnabled;
    this.store.set({ camEnabled: enable });
    this.client?.enableCam(enable);
    this.refreshTracks();
  }

  async flipCamera(): Promise<void> {
    const client = this.client;
    if (!client) return;
    const cams = await client.getAllCams();
    const current = client.selectedCam.deviceId;
    const next = cams.find((cam) => cam.deviceId !== current);
    if (next) client.updateCam(next.deviceId);
  }

  selectAudio(deviceId: string): void {
    this.client?.updateSpeaker(deviceId);
    this.store.set({ selectedAudio: deviceId });
  }

  sendText(text: string): void {
    const client = this.client;
    if (!client) return;
    if (!this.botSupports(2, 3)) {
      // Bots older than RTVI 2.3.0 don't echo text input back as user-input.
      this.store.set((state) => ({
        conversation: addUserInput(state.conversation, text, true),
      }));
    }
    client
      .sendText(text)
      .catch((error: unknown) => this.log('error', errorMessage(error)));
  }

  async refreshDevices(): Promise<void> {
    const client = this.client;
    if (!client) return;
    const audioDevices = (await client.getAllSpeakers()) as MediaDeviceInfo[];
    this.store.set({
      audioDevices,
      selectedAudio:
        client.selectedSpeaker.deviceId ?? this.store.get().selectedAudio,
    });
  }

  /**
   * Plays the bot through the loudspeaker, as a call on speakerphone, unless a
   * Bluetooth device is connected. Phones otherwise start a call on the
   * earpiece.
   */
  private async useLoudspeaker(): Promise<void> {
    await this.refreshDevices();
    const { audioDevices } = this.store.get();
    const bluetooth = audioDevices.find((d) => /bluetooth/i.test(d.deviceId));
    const speaker = audioDevices.find((d) => d.deviceId === 'SPEAKERPHONE');
    const device = bluetooth ?? speaker;
    if (device) this.selectAudio(device.deviceId);
  }

  /**
   * Reads the tracks from the client. Daily reports a local track started
   * before its participants hold it, and they briefly keep the track it
   * replaces, ended. So the started track takes its kind's place, and a live
   * track the app holds stays in place of an ended one.
   */
  private refreshTracks(started?: globalThis.MediaStreamTrack): void {
    const client = this.client;
    if (!client) return;
    const tracks = client.tracks();
    const held = this.store.get().tracks?.local;
    for (const kind of ['audio', 'video'] as const) {
      if (started && (started.kind === 'audio') === (kind === 'audio')) {
        tracks.local[kind] = started;
      } else if (
        tracks.local[kind]?.readyState === 'ended' &&
        held?.[kind]?.readyState === 'live'
      ) {
        tracks.local[kind] = held[kind];
      }
    }
    this.store.set({ tracks });
  }

  private isCurrent(session: number): boolean {
    return session === this.generation;
  }

  private botSupports(major: number, minor: number): boolean {
    const version = this.store.get().botReady?.version;
    if (!version) return false;
    const [botMajor = 0, botMinor = 0] = version.split('.').map(Number);
    return botMajor > major || (botMajor === major && botMinor >= minor);
  }

  private log(name: string, data?: unknown): void {
    this.store.set((state) => ({ events: addEvent(state.events, name, data) }));
  }

  /** The client's callbacks, ignored once the session they belong to is left. */
  private callbacks(session: number): RTVIEventCallbacks {
    const current = () => this.isCurrent(session);
    const log =
      (name: string) =>
      (data?: unknown): void => {
        if (current()) this.log(name, data);
      };
    const set = (update: Parameters<Store<SessionState>['set']>[0]) => {
      if (current()) this.store.set(update);
    };
    const participant = (p: { name?: string; local: boolean }) =>
      p.name || (p.local ? 'local' : 'remote');

    return {
      onTransportStateChanged: (transportState) => {
        set({ transportState });
        log('transportStateChanged')(transportState);
      },
      onConnected: () => log('connected')(),
      onDisconnected: () => {
        set({ botSpeaking: false });
        log('disconnected')();
      },
      onError: (message) => {
        const text = errorMessage(message.data);
        set((state) => ({
          error: text,
          events: addEvent(state.events, 'error', text),
        }));
      },
      onMessageError: (message) => log('messageError')(message.data),
      onBotConnected: (p) => log('botConnected')(participant(p)),
      onBotDisconnected: (p) => log('botDisconnected')(participant(p)),
      onParticipantJoined: (p) => log('participantJoined')(participant(p)),
      onParticipantLeft: (p) => log('participantLeft')(participant(p)),
      onBotReady: (botReady) => {
        set({ botReady });
        log('botReady')(botReady);
        if (current()) {
          this.refreshTracks();
          this.refreshDevices();
        }
      },
      onTrackStarted: (track, p) => {
        log('trackStarted')(`${track.kind}, ${p ? participant(p) : 'unknown'}`);
        if (current()) this.refreshTracks(p?.local ? track : undefined);
      },
      onTrackStopped: (track, p) => {
        log('trackStopped')(`${track.kind}, ${p ? participant(p) : 'unknown'}`);
        if (current()) this.refreshTracks();
      },
      onAvailableSpeakersUpdated: () => current() && this.refreshDevices(),
      onSpeakerUpdated: (speaker) => set({ selectedAudio: speaker.deviceId }),
      onCamUpdated: () => current() && this.refreshTracks(),

      onClientUserAudioLevel: (userLevel) => set({ userLevel }),
      onClientBotAudioLevel: (botLevel) => set({ botLevel }),
      // The bot's own measures, sent when its pipeline enables them, for
      // transports that report no levels.
      onServerUserAudioLevel: (data) => set({ userLevel: data.value }),
      onServerBotAudioLevel: (data) => set({ botLevel: data.value }),

      onUserStartedSpeaking: () => log('userStartedSpeaking')(),
      onUserStoppedSpeaking: () => log('userStoppedSpeaking')(),
      onBotStartedSpeaking: () => {
        set({ botSpeaking: true });
        log('botStartedSpeaking')();
      },
      onBotStoppedSpeaking: () => {
        set((state) => ({
          botSpeaking: false,
          conversation: markBotStoppedSpeaking(state.conversation),
        }));
        log('botStoppedSpeaking')();
      },
      onBotInterrupted: () => log('botInterrupted')(),
      onUserMuteStarted: () => log('userMuteStarted')(),
      onUserMuteStopped: () => log('userMuteStopped')(),
      onVadUserStartedSpeaking: () => log('vadUserStartedSpeaking')(),
      onVadUserStoppedSpeaking: () => log('vadUserStoppedSpeaking')(),

      onUserInput: (data) => {
        set((state) => ({
          conversation: addUserInput(state.conversation, data.text, data.final),
        }));
        log('userInput')(data);
      },
      onBotOutput: (data) => {
        set((state) => ({
          conversation: addBotOutput(state.conversation, data),
        }));
        if (data.output_type === 'word') return;
        if (data.segment_id !== undefined && data.segment_id !== null) {
          const status = data.spoken_status;
          if (
            this.loggedStatus.has(data.segment_id) &&
            this.loggedStatus.get(data.segment_id) === status
          ) {
            return;
          }
          this.loggedStatus.set(data.segment_id, status);
        }
        log('botOutput')(data);
      },
      onBotExpression: log('botExpression'),
      onBotDeliveryUpdated: log('botDeliveryUpdated'),
      onMetrics: (data) =>
        set((state) => ({ metrics: addMetrics(state.metrics, data) })),
      onUserLlmText: log('userLlmText'),
      onSystemLog: log('systemLog'),
      onBotLlmMarker: log('botLlmMarker'),
      onSttRawText: log('sttRawText'),
      onLlmRawText: log('llmRawText'),
      onTtsRawText: log('ttsRawText'),
      onBotLlmStarted: () => {
        set((state) => ({ conversation: endBotMessage(state.conversation) }));
        log('botLlmStarted')();
      },
      onBotLlmStopped: () => log('botLlmStopped')(),
      onBotTtsStarted: () => log('botTtsStarted')(),
      onBotTtsStopped: () => log('botTtsStopped')(),
      onBotLlmSearchResponse: log('botLlmSearchResponse'),
      onLLMFunctionCallStarted: log('llmFunctionCallStarted'),
      onLLMFunctionCallInProgress: log('llmFunctionCallInProgress'),
      onLLMFunctionCallStopped: log('llmFunctionCallStopped'),
      onFlowNodeEntered: log('flowNodeEntered'),
      onServerMessage: log('serverMessage'),
      onDeviceError: (error) => log('deviceError')(error.message),
    };
  }
}

function errorMessage(error: unknown): string {
  if (typeof error === 'string') return error;
  if (error instanceof Error) return error.message;
  if (typeof error === 'object' && error !== null) {
    const record = error as Record<string, unknown>;
    for (const key of ['error', 'message', 'data']) {
      const value = record[key];
      if (typeof value === 'string') return value;
      if (typeof value === 'object' && value !== null)
        return errorMessage(value);
    }
  }
  return 'Something went wrong.';
}
