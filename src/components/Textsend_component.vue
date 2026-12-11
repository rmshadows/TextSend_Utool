<template>
  <div
    class="textsend-component"
    :class="{ dragging }"
    @dragenter.prevent="onDragEnter"
    @dragleave.prevent="onDragLeave"
    @dragover.capture.prevent="onDragOver"
    @drop.capture.prevent="onDrop"
    @paste="onPaste"
  >
    <div class="file-panel">
      <div class="file-toolbar">
        <n-button size="small" :title="t('left_click_files_up_to_50_right_click_or')"
          @click="btnPickFiles" @contextmenu.prevent="btnPickFolders">{{ t('files') }}</n-button>
        <n-button type="primary" size="small" :disabled="!canSendNow" :title="t('image_preview_first_then_queued_files_ot')"
          @click="sendSmart">{{ t('send') }}</n-button>
        <n-button size="small" :disabled="!canCancel" :title="t('stop_this_transfer_the_queue_stays')"
          @click="btnCancelFile">{{ t('cancel') }}</n-button>
        <n-button size="small" :disabled="!canClearQueue" :title="t('clear_the_queue_does_not_stop_a_transfer')"
          @click="btnClearQueue">{{ t('clear') }}</n-button>
        <n-button v-if="showSessionBtns" size="small" class="online-btn"
          :type="authPending.length ? 'primary' : 'default'"
          :title="t('pending_requests_app_clients_and_browser')"
          @click="openOnlineDialog">{{ onlineBtnText }}</n-button>
        <div class="toolbar-side">
          <n-button
            v-if="headerWebVisible"
            size="small"
            class="web-bar-btn"
            :type="headerWebRunning ? 'primary' : 'default'"
            :title="headerWebRunning
              ? (headerWebBrief || t('web_mode_is_running'))
              : t('browser_mode_a_plain_b_encrypted_c_cert_')"
            @click="openWebBridge"
          >{{ headerWebRunning ? (headerWebBrief || t('web_on')) : t('web') }}</n-button>
          <n-button size="small" :title="t('open_downloads_textsend')"
            @click="btnOpenInbox">{{ t('downloads') }}</n-button>
          <n-button size="small" :title="t('shortcuts_version_and_android_download')"
            @click="btnHelp">{{ t('help') }}</n-button>
        </div>
      </div>
      <div v-if="fileStat.progress" class="file-meter">
        <n-progress type="line" :percentage="progressPct" :show-indicator="false" :height="5" :border-radius="99" />
        <div class="file-meter-text" :title="progressTitle">{{ progressLabel }}</div>
      </div>
      <div v-if="queueItems.length" class="file-queue">
        <div class="file-queue-head">
          <span>{{ fileBusy ? t('sending') : t('queued') }} {{ queueItems.length }}</span>
        </div>
        <div v-for="(it, idx) in queueItems" :key="it.id" class="file-row"
          :class="{ 'file-row--busy': fileBusy && idx === 0 }">
          <span class="file-name" :title="it.path">{{ it.tree ? it.tree + '/' + it.rel : it.name }}</span>
          <button type="button" class="row-x" :disabled="fileBusy" :title="t('remove_from_the_queue')" @click="btnRemove(it.id)">×</button>
        </div>
      </div>
    </div>
    <!-- 文本框 -->
    <div class="input">
      <div class="input-padding-div">
        <div v-if="pastePreview" class="paste-preview">
          <img class="paste-thumb" :src="pastePreview.thumb || pastePreview.path" :title="t('view_larger')" @click="showPasteLarge" />
          <div class="paste-meta">
            <div>{{ t('picture') }} {{ pasteSizeText }}</div>
            <div class="paste-hint">{{ t('send_transmits_it_backspace_clears') }}</div>
          </div>
          <button type="button" class="paste-clear" :title="t('clear_preview')" @click="clearPastePreview">×</button>
        </div>
        <!-- 下面div有多大，文本输入框就有多大 -->
        <div class="input-div">
          <n-input class="input-textarea" :value="inputText" type="textarea"
            :clearable=true :placeholder="placeholder" show-count @update-value="inputOnUpdate" autofocus="true"
            :loading="isLoading" @keydown="onInputKeydown" />
        </div>
      </div>
    </div>

    <div class="control-panel">
      <div class="control-row control-row--main">
        <div class="ip-wrap" :title="mbStore.isServerStart ? (ipAddr + t('stop_the_service_to_change_this')) : ipAddr">
          <n-select :value="ipAddr" :options="ipAddrList" size="small"
            :disabled="mbStore.isServerStart"
            :render-option="renderIpOption" :render-label="renderIpLabel"
            @update:value="selectOnUpdateValue" @update-show="onIpShow" />
        </div>
        <div class="port-wrap" :title="mbStore.isServerStart ? t('stop_the_service_before_changing_the_por') : t('listen_port')">
          <n-input-number :value="portNumber" :show-button="false"
            :disabled="mbStore.isServerStart"
            :validator="portNumberValidator" size="small" :min="1" :max="65535"
            :format="portNumberFormator" :placeholder="t('port')" @update:value="inputNumberUpdate" />
        </div>
        <n-button type="primary" size="small" class="launch-btn"
          :title="mbStore.serverMode
            ? (mbStore.isServerStart
              ? t('stop_connected_clients_will_drop')
              : (t('left_click_starts_for_1_person_right_cli') + maxClients + t('change_it_in_settings')))
            : (mbStore.isConnected ? t('disconnect') : t('connect_the_box_needs_ts_k'))"
          @click="btnLaunch" @contextmenu.prevent="btnLaunchContextMenu">
          {{ launchBtnText }}</n-button>
        <n-button size="small"
          :title="t('switch_server_client_unavailable_while_c')"
          @click="btnChangeMode" :disabled="changeModeBtnStat">
          {{ changeModeBtnText }}</n-button>
        <n-button size="small"
          :title="t('lan_discovery_auth_limits_and_connection')"
          @click="openSettings">{{ t('settings') }}</n-button>
      </div>
      <div class="control-row control-row--secondary">
        <div v-if="mbStore.serverMode" class="control-row-left">
          <n-checkbox class="auto-start-chk" size="small"
            :checked="autoStartServer" :title="t('start_the_server_when_the_plugin_opens_o')"
            @update:checked="onAutoStartChange">{{ t('start_on_open') }}</n-checkbox>
          <n-checkbox class="custom-pin-chk" size="small" :checked="customPinEnabled"
            :title="t('use_the_same_8_digit_pin_each_time_the_s')"
            @update:checked="onCustomPinEnabledChange">{{ t('fixed_pin') }}</n-checkbox>
          <n-input v-model:value="customPinDraft" class="custom-pin-input" size="small" maxlength="8"
            :placeholder="t('s_5745de88')" :title="t('enter_8_digits_then_turn_on_fixed_pin')"
            :allow-input="onlyPinDigits" @blur="onCustomPinBlur" />
          <span class="send-target-label" :title="t('default_sends_to_app_and_the_web_page')">{{ t('to') }}</span>
          <n-select class="send-target-select" size="small" :value="sendTargetIndex" :options="sendTargetOptions"
            :consistent-menu-width="false" @update:value="onSendTargetChange" />
          <span v-if="lanDiscover" class="lan-on-hint" :title="t('discovery_is_on_details_are_in_settings')">{{ t('lan_on') }}</span>
        </div>
        <div v-else class="control-row-left">
          <n-checkbox class="remember-client-chk" size="small" :checked="rememberClientConnection"
            :title="t('fill_the_last_ip_port_and_pin_next_time_')"
            @update:checked="onRememberClientChange">{{ t('remember_last') }}</n-checkbox>
          <span v-if="lanDiscover" class="lan-on-hint" :title="t('discovery_is_on_details_are_in_settings')">{{ t('lan_on') }}</span>
        </div>
      </div>
      <div v-if="!mbStore.serverMode && lanDiscover" class="lan-peers">
        <div class="lan-peers-title">
          <span v-if="lanProbing" class="lan-probe-light" :title="t('looking')" aria-hidden="true"></span>
          <span class="lan-peers-label">{{ lanPeerLabel }}</span>
          <button v-if="showLanProbe" type="button" class="lan-probe-btn" @click="probeLanOnce">{{ t('probe') }}</button>
        </div>
        <button v-for="p in lanPeers" :key="p.host + ':' + p.tcpPort" type="button" class="lan-peer"
          :class="{ 'lan-peer--sas': !!authSasByHost[p.host] }"
          :title="lanPeerTitle(p)"
          @click="applyLanPeer(p)">
          <span>{{ lanPeerText(p) }}</span>
          <small v-if="authSasByHost[p.host]" class="lan-peer-sas">{{ t('check') }} {{ authSasByHost[p.host] }} · {{ t('click_again_to_cancel') }}</small>
        </button>
      </div>
      <n-modal v-model:show="showOnlinePanel">
        <n-card class="session-card" :title="t('online')" :bordered="false" size="small" role="dialog" aria-modal="true">
          <div class="online-section">
            <div class="online-section-title">{{ t('pending') }} {{ authPending.length }}</div>
            <div v-if="!authPending.length" class="session-empty">{{ t('no_requests') }}</div>
            <div v-else class="auth-panel">
              <div v-for="(p, i) in authPending" :key="p.host" class="auth-row"
                :class="{ 'auth-row--on': sessionFocus === 'auth' && i === authIndex }"
                @click="sessionFocus = 'auth'; authIndex = i">
                <div class="auth-name" :title="p.host">
                  <div>{{ p.name }}</div>
                  <div class="auth-host">{{ p.host }}<template v-if="p.sas"> · {{ t('check_2') }} {{ p.sas }}</template></div>
                </div>
                <span class="auth-actions">
                  <button type="button" class="auth-btn" :title="t('allow_after_the_check_codes_match_alt_y')"
                    @click="onAuthDecide(p.host, 'allow')">{{ t('allow') }}</button>
                  <button type="button" class="auth-btn" :title="t('deny_and_start_cooldown_alt_n')"
                    @click="onAuthDecide(p.host, 'deny')">{{ t('deny') }}</button>
                  <button type="button" class="auth-btn" :title="t('block_and_deny_alt_b')"
                    @click="onAuthDecide(p.host, 'blacklist')">{{ t('block') }}</button>
                </span>
              </div>
              <button v-if="authPending.length > 1" type="button" class="auth-btn auth-btn--all"
                :title="t('deny_every_request_and_start_cooldown_fo')"
                @click="onAuthDenyAll">{{ t('deny_all') }}</button>
            </div>
          </div>
          <div class="online-section">
            <div class="online-section-title">{{ t('connected') }} {{ onlineCount }}{{ onlineCap }}</div>
            <div v-if="!onlineCount" class="session-empty">{{ t('no_clients_yet') }}</div>
            <div v-else class="auth-panel">
              <div v-for="(c, i) in aliveClients" :key="'app:' + c.host + ':' + c.port" class="auth-row"
                :class="{ 'auth-row--on': sessionFocus === 'clients' && i === clientIndex }"
                @click="sessionFocus = 'clients'; clientIndex = i">
                <div class="auth-name"
                  :title="'App · ' + (c.name ? t('name_from_the_access_request') : '') + t('port_2') + c.port">
                  <div>{{ c.label || c.host }}</div>
                  <div class="auth-host">App</div>
                </div>
                <span class="auth-actions">
                  <button type="button" class="auth-btn" :title="t('disconnect_2') + c.host + '（Alt+K）'"
                    @click="onKick(c.host)">{{ t('kick') }}</button>
                  <button type="button" class="auth-btn" :title="t('block_and_kick') + c.host + '（Alt+B）'"
                    @click="onBlacklistClient(c.host)">{{ t('block') }}</button>
                </span>
              </div>
              <div v-for="(host, i) in webHosts" :key="'web:' + host + ':' + i" class="auth-row"
                :class="{ 'auth-row--on': sessionFocus === 'web' && i === webIndex }"
                @click="sessionFocus = 'web'; webIndex = i">
                <div class="auth-name" :title="t('web_page') + host">
                  <div>{{ host }}</div>
                  <div class="auth-host">{{ t('browser') }}</div>
                </div>
                <span class="auth-actions">
                  <button type="button" class="auth-btn" :title="t('disconnect_2') + host + '（Alt+K）'"
                    @click="onKickWeb(i, host)">{{ t('kick') }}</button>
                  <button type="button" class="auth-btn" :title="t('block_this_browser_and_disconnect') + host + '（Alt+B）'"
                    @click="onBlacklistWeb(i, host)">{{ t('block') }}</button>
                </span>
              </div>
              <button v-if="aliveClients.length > 1" type="button" class="auth-btn auth-btn--all"
                :title="t('disconnect_every_app_the_service_stays_u')"
                @click="onKickAll">{{ t('kick_all_apps') }}</button>
              <button v-if="webHosts.length > 1" type="button" class="auth-btn auth-btn--all"
                :title="t('disconnect_every_browser_web_mode_stays_')"
                @click="onKickWebAll">{{ t('kick_all_browsers') }}</button>
            </div>
          </div>
          <div class="auth-keys">{{ t('alt_y_allow_alt_n_deny_alt_b_block_alt_k') }}</div>
        </n-card>
      </n-modal>
      <n-modal v-model:show="showSettings">
        <n-card class="help-card settings-card" :title="t('settings')" :bordered="false" size="small" role="dialog" aria-modal="true">
          <template #header-extra>
            <div class="settings-actions">
              <n-button size="small" :title="t('reset_discovery_auth_port_pin_bounce_pag')"
                @click="resetSettings">{{ t('reset') }}</n-button>
              <n-button size="small" @click="showSettings = false">{{ t('cancel') }}</n-button>
              <n-button type="primary" size="small" @click="saveSettings">{{ t('save') }}</n-button>
            </div>
          </template>
          <div class="settings-form">
            <div class="settings-tabs">
              <button type="button" class="web-chip" :class="{ on: settingsPage === 'general' }"
                @click="settingsPage = 'general'">{{ t('general') }}</button>
              <button type="button" class="web-chip" :class="{ on: settingsPage === 'web' }"
                @click="settingsPage = 'web'">{{ t('web') }}</button>
            </div>
            <div class="settings-body">
            <div v-show="settingsPage === 'general'" class="settings-page">
            <label class="settings-row">{{ t('language') }}
              <span class="pin-unit">
                <button type="button" class="web-chip" :class="{ on: uiLang === 'zh' }" @click="chooseLang('zh')">中文</button>
                <button type="button" class="web-chip" :class="{ on: uiLang === 'en' }" @click="chooseLang('en')">English</button>
              </span>
            </label>
            <div class="settings-note">{{ t('chinese_by_default_a_click_previews_save') }}</div>
            <n-checkbox :checked="draftLanDiscover"
              :title="t('off_by_default_others_can_see_this_devic')"
              @update:checked="onDraftLanDiscover">{{ t('lan_discovery') }}</n-checkbox>
            <label class="settings-row">{{ t('discovery_mode') }}
              <span class="pin-unit">
                <button type="button" class="web-chip" :class="{ on: draftLanAuto }" :disabled="!draftLanDiscover"
                  @click="draftLanAuto = true">{{ t('auto_scan') }}</button>
                <button type="button" class="web-chip" :class="{ on: !draftLanAuto }" :disabled="!draftLanDiscover"
                  @click="draftLanAuto = false">{{ t('manual_scan') }}</button>
              </span>
            </label>
            <div class="settings-note">{{ t('auto_by_default_manual_waits_for_a_scan') }}</div>
            <n-checkbox :checked="draftLanPause" :disabled="!draftLanDiscover"
              :title="t('on_by_default_pause_discovery_while_some')"
              @update:checked="onDraftLanPause">{{ t('pause_discovery_while_connected') }}</n-checkbox>
            <n-checkbox :checked="draftLanAnnounce" :disabled="!draftLanDiscover"
              :title="t('on_by_default_about_once_a_second_off_me')"
              @update:checked="onDraftLanAnnounce">{{ t('announce_online') }}</n-checkbox>
            <n-checkbox :checked="draftLanFollow" :disabled="!draftLanDiscover"
              :title="t('on_by_default_the_udp_discovery_port_mat')"
              @update:checked="onDraftLanFollow">{{ t('discovery_port_follows_listen_port') }}</n-checkbox>
            <label class="settings-row" :title="t('same_number_as_the_connection_default_54')">{{ t('discovery_port') }}
              <n-input-number v-model:value="draftLanPort" :min="1" :max="65535" :show-button="false"
                size="small" :disabled="!draftLanDiscover || draftLanFollow" />
            </label>
            <label class="settings-row" :title="t('s_95207bc5')">{{ t('right_click_client_cap') }}
              <n-input-number v-model:value="draftMaxClients" :min="1" :max="64" :show-button="false" size="small" />
            </label>
            <label class="settings-row" :title="t('how_many_access_requests_one_ip_may_send')">{{ t('auth_rate_per_min_ip') }}
              <n-input-number v-model:value="draftAuthRate" :min="1" :max="60" :show-button="false" size="small" />
            </label>
            <label class="settings-row" :title="t('after_deny_that_ip_stays_quiet_0_means_n')">{{ t('deny_cooldown_sec') }}
              <n-input-number v-model:value="draftAuthCool" :min="0" :max="86400" :show-button="false" size="small" />
            </label>
            <div class="settings-bl">
              <div class="settings-bl-title" :title="t('listed_addresses_are_refused_quietly')">{{ t('auth_blocklist') }}</div>
              <div class="settings-bl-list">
                <div v-if="draftBlacklistItems.length === 0" class="settings-bl-empty">{{ t('empty') }}</div>
                <div v-for="ip in draftBlacklistVisible" :key="ip" class="settings-bl-row">
                  <button type="button" class="settings-bl-ip" :title="t('click_to_edit') + ip"
                    @click="startBlacklistEdit(ip)">{{ ip }}</button>
                  <button type="button" class="settings-bl-del" :title="t('remove_this_line')"
                    @click="removeBlacklistItem(ip)">×</button>
                </div>
              </div>
              <n-input v-model:value="draftBlacklistInput" size="small" :placeholder="t('ip_then_enter')"
                :title="t('ipv4_or_ipv6_click_a_row_to_edit_then_en')"
                @keydown.enter.prevent="commitBlacklistInput" />
              <div class="settings-bl-tip">{{ t('click_a_row_to_edit_removes_it_app_only') }}</div>
            </div>
            <n-checkbox :checked="draftPinRotate" :disabled="customPinEnabled"
              :title="t('off_by_default_exclusive_with_fixed_pin_')"
              @update:checked="onDraftPinRotate">{{ t('rotate_app_pin') }}</n-checkbox>
            <label class="settings-row" :title="t('seconds_10_1800_minutes_1_30_use_seconds')">{{ t('interval') }}
              <span class="pin-unit">
                <n-input-number v-model:value="draftPinRotateAmount" :show-button="false" size="small"
                  :disabled="customPinEnabled || !draftPinRotate" />
                <button type="button" class="web-chip" :class="{ on: draftPinUnit === 'sec' }"
                  :disabled="customPinEnabled || !draftPinRotate" @click="setPinUnit('sec')">{{ t('sec') }}</button>
                <button type="button" class="web-chip" :class="{ on: draftPinUnit === 'min' }"
                  :disabled="customPinEnabled || !draftPinRotate" @click="setPinUnit('min')">{{ t('min') }}</button>
              </span>
            </label>
            <div class="settings-note">{{ t('rotate_is_off_by_default_interval_30_sec') }}</div>
            <n-checkbox :checked="draftPinSync" :disabled="customPinEnabled"
              :title="t('off_by_default_the_web_short_code_interv')"
              @update:checked="onDraftPinSync">{{ t('sync_interval_to_web_mode') }}</n-checkbox>
            <div class="settings-note">{{ t('off_by_default_when_on_the_web_short_cod') }}</div>
            </div>
            <div v-show="settingsPage === 'web'" class="settings-page">
            <n-checkbox :checked="draftWebExclusive"
              :title="t('off_by_default_when_on_starting_the_web_')"
              @update:checked="onDraftWebExclusive">{{ t('web_and_app_are_exclusive') }}</n-checkbox>
            <n-checkbox :checked="draftShortCode"
              :title="t('off_by_default_a_browser_can_open_the_ad')"
              @update:checked="onDraftShortCode">{{ t('allow_short_code') }}</n-checkbox>
            <n-checkbox :checked="draftShortRotate" :disabled="!draftShortCode"
              :title="t('off_by_default_only_the_code_changes_ope')"
              @update:checked="onDraftShortRotate">{{ t('rotate_web_short_code') }}</n-checkbox>
            <label class="settings-row" :title="t('seconds_10_1800_minutes_1_30_default_180')">{{ t('short_code_interval') }}
              <span class="pin-unit">
                <n-input-number v-model:value="draftShortRotateAmount" :show-button="false" size="small"
                  :disabled="!draftShortCode || !draftShortRotate || draftPinSync" />
                <button type="button" class="web-chip" :class="{ on: draftShortUnit === 'sec' }"
                  :disabled="!draftShortCode || !draftShortRotate || draftPinSync" @click="setShortUnit('sec')">{{ t('sec') }}</button>
                <button type="button" class="web-chip" :class="{ on: draftShortUnit === 'min' }"
                  :disabled="!draftShortCode || !draftShortRotate || draftPinSync" @click="setShortUnit('min')">{{ t('min') }}</button>
              </span>
            </label>
            <div class="settings-note">{{ t('short_code_and_rotate_are_off_by_default') }}</div>
            <n-checkbox :checked="draftWebBounce"
              :title="t('off_by_default_the_qr_copy_and_browser_o')"
              @update:checked="onDraftWebBounce">{{ t('scan_via_public_bounce') }}</n-checkbox>
            <label class="settings-row settings-bounce"
              :title="t('a_domain_is_enough_such_as_example_com_d')">{{ t('bounce_page') }}
              <n-input v-model:value="draftWebBounceBase" size="small" placeholder="example.com" />
            </label>
            <div class="settings-bl">
              <div class="settings-bl-title" :title="t('listed_addresses_get_403_and_their_conne')">{{ t('web_page_blocklist') }}</div>
              <div class="settings-bl-list">
                <div v-if="draftWebBlacklistItems.length === 0" class="settings-bl-empty">{{ t('empty') }}</div>
                <div v-for="ip in draftWebBlacklistVisible" :key="'w:' + ip" class="settings-bl-row">
                  <button type="button" class="settings-bl-ip" :title="t('click_to_edit') + ip"
                    @click="startWebBlacklistEdit(ip)">{{ ip }}</button>
                  <button type="button" class="settings-bl-del" :title="t('remove_this_line')"
                    @click="removeWebBlacklistItem(ip)">×</button>
                </div>
              </div>
              <n-input v-model:value="draftWebBlacklistInput" size="small" :placeholder="t('ip_then_enter')"
                :title="t('web_page_only_app_access_has_its_own_lis')"
                @keydown.enter.prevent="commitWebBlacklistInput" />
              <div class="settings-bl-tip">{{ t('click_a_row_to_edit_removes_it') }}</div>
            </div>
            </div>
            <div class="settings-hint">{{ t('scan_the_qr_in_normal_use_with_discovery') }}</div>
            </div>
          </div>
        </n-card>
      </n-modal>
      <n-modal v-model:show="showWeb">
        <n-card class="web-card" :title="t('web')" :bordered="false" size="small" role="dialog" aria-modal="true">
          <div class="web-ways">
            <button type="button" class="web-chip" :class="{ on: webWay === 'A' }" @click="selectWebWay('A')">{{ t('a_plain') }}</button>
            <button type="button" class="web-chip" :class="{ on: webWay === 'B' }" @click="selectWebWay('B')">{{ t('b_encrypted') }}</button>
            <button type="button" class="web-chip" :class="{ on: webWay === 'C' }" @click="selectWebWay('C')">{{ t('c_cert') }}</button>
          </div>
          <div class="web-hint">{{ webHint }}</div>
          <n-input-number class="web-port" :value="webPort" :show-button="false" size="small"
            :min="1" :max="65535" :placeholder="t('port')" @update:value="onWebPort" />
          <n-button type="primary" size="small" class="web-go" @click="toggleWebBridge">{{ webPowerLabel }}</n-button>
          <n-button v-if="webWay === 'C'" size="small" class="web-go web-side" @click="revealWebCa">{{ t('root_cert') }}</n-button>
          <div class="web-state">{{ webState }}</div>
          <button v-if="webShortText" type="button" class="web-short" :title="t('click_to_copy_the_web_code')"
            @click="copyWebShort">{{ webShortText }}</button>
          <div class="web-actions">
            <n-button size="small" @click="copyWebLink">{{ t('copy_link') }}</n-button>
            <n-button size="small" @click="openWebLink">{{ t('browser') }}</n-button>
            <n-button size="small" :title="t('drop_this_qr_and_start_a_new_session')" @click="refreshWeb">{{ t('new_session') }}</n-button>
          </div>
          <div class="web-hint">{{ t('open_with_the_qr_code_send_and_ctrl_ente') }}</div>
          <img v-if="webQr" class="web-qr" :src="webQr" :alt="t('web_qr_code')" />
          <div v-else class="web-qr web-qr--empty">{{ webQrEmpty }}</div>
        </n-card>
      </n-modal>
      <n-modal v-model:show="showHelp">
        <n-card class="help-card" :title="t('help')" :bordered="false" size="small" role="dialog" aria-modal="true">
          <div class="help-scroll">
            <pre class="help-text">{{ helpText }}</pre>
            <div class="about-in-help">
              <div class="about-in-help-title">{{ t('about') }}</div>
              <div class="about-line">{{ t('name') }}{{ labelColon }}{{ t('utools_plugin_name') }}</div>
              <div class="about-line">{{ t('author') }}{{ labelColon }}{{ mbStore.author }}</div>
              <div class="about-line">{{ t('version') }}{{ labelColon }}{{ mbStore.version }}</div>
              <div class="about-download">
                <div class="about-download-title">{{ t('android_download') }}</div>
                <div class="about-download-links">
                  <div class="about-link-wrap"
                    @mouseenter="onDownloadHover('github')" @mouseleave="onDownloadLeave">
                    <button type="button" class="about-link" @click="openAndroidGithub">GitHub</button>
                    <div v-if="hoverDownloadQr === 'github'" class="about-qr-pop">
                      <img v-if="downloadQrSrc.github" class="about-qr-img" :src="downloadQrSrc.github" alt="GitHub" width="80" height="80" />
                      <span v-else class="about-qr-hint">{{ t('loading') }}</span>
                      <span v-if="downloadQrSrc.github" class="about-qr-hint">{{ t('scan_to_download') }}</span>
                    </div>
                  </div>
                  <div class="about-link-wrap"
                    @mouseenter="onDownloadHover('gitee')" @mouseleave="onDownloadLeave">
                    <button type="button" class="about-link" @click="openAndroidGitee">Gitee</button>
                    <div v-if="hoverDownloadQr === 'gitee'" class="about-qr-pop">
                      <img v-if="downloadQrSrc.gitee" class="about-qr-img" :src="downloadQrSrc.gitee" alt="Gitee" width="80" height="80" />
                      <span v-else class="about-qr-hint">{{ t('loading') }}</span>
                      <span v-if="downloadQrSrc.gitee" class="about-qr-hint">{{ t('scan_to_download') }}</span>
                    </div>
                  </div>
                </div>
                <div class="about-download-note">{{ t('hover_for_a_qr_code_click_to_open_in_a_b') }}</div>
              </div>
            </div>
          </div>
        </n-card>
      </n-modal>
      <n-modal v-model:show="showPasteBig">
        <n-card class="paste-big-card" :title="pasteBigTitle" :bordered="false" size="small" role="dialog" aria-modal="true">
          <img v-if="pasteBigSrc" class="paste-big-img" :src="pasteBigSrc" />
        </n-card>
      </n-modal>
    </div>
    <div v-if="dragging" class="drop-mask">{{ t('drop_here_to_queue') }}</div>
  </div>
</template>

<script setup>
import { NInput, NButton, NSelect, NInputNumber, NCard, NModal, NProgress, NCheckbox } from "naive-ui";
import { ref, watch, computed, onMounted, onUnmounted, h } from "vue"
import { useTextsendStore } from '../stores/textsendStore'
import { useMainbodyStore } from '../stores/mainbodyStore'
import { useQrStore } from '../stores/qrStore'
import { useMessage } from 'naive-ui'
import * as js from "../js/tsc"
import * as settings from "../js/settings"
import { t, user, uiLang, applyUiLang, helpBody } from "../js/i18n"
import { ANDROID_DOWNLOAD, openExternalUrl, ensureLinkQrImg } from "../js/links"
import {
  headerWebVisible,
  headerWebRunning,
  headerWebBrief,
} from "../js/headerNav"


// 可以在组件中的任意位置访问 `store` 变量 ✨
const tsStore = useTextsendStore();
const mbStore = useMainbodyStore();
const qrStore = useQrStore();

// 弹窗
// const message = useMessage();
// 为了在setup外使用
function localizeMessage(raw) {
  const call = (kind) => (msg) => raw[kind](user(msg));
  return {
    error: call("error"),
    success: call("success"),
    warning: call("warning"),
    info: call("info"),
  };
}
try {
  window.$message = localizeMessage(useMessage());
} catch (e) {
  console.error("useMessage failed:", e);
  window.$message = {
    error: (msg) => console.error(user(msg)),
    success: (msg) => console.log(user(msg)),
    warning: (msg) => console.warn(user(msg)),
    info: (msg) => console.log(user(msg)),
  };
}

// 错误弹窗见 tsc.js errorHandler

// 定义函数
// 文本框
// 更新文本框
const inputOnUpdate = (value) => {
  tsStore.setInputTextValue(value);
}

// 选择框
/**
 * 更新IP列表
 */
const updateIpAddrList = () => {
  const list = js.UgetIpAddrList();
  const cur = tsStore.ipAddr;
  if (cur && !list.some((x) => x.value === cur)) {
    list.unshift({ label: cur, value: cur });
  }
  tsStore.setIpAddrListValue(list);
}
const onIpShow = (show) => {
  if (show) {
    updateIpAddrList();
  }
}
/**
 * 当选择 IP 变动
 */
const selectOnUpdateValue = (value, option) => {
  if (!value || value === tsStore.ipAddr) {
    return;
  }
  tsStore.setIpAddrValue(value);
  settings.setSavedListenIp(value);
}

// 端口数字输入
/**
 * 格式化为整数
 * @param {Number} value 
 * 返回String ！
 */
const portNumberFormator = (value) => {
  if ((value % 1) != 0) {
    return String(parseInt(value));
  }
  return String(value);
}
/**
 * 验证端口号是否合规 （要求大于0） 
 * @param {Number} x 
 */
const portNumberValidator = (x) => x > 0;
/**
 * 更新端口号
 * @param {*} value 
 */
const inputNumberUpdate = (value) => {
  tsStore.setPortNumberValue(value);
  settings.setSavedListenPort(value);
}

const autoStartServer = ref(settings.getAutoStartServer());
let autoStartLaunched = false;

const onAutoStartChange = (checked) => {
  autoStartServer.value = !!checked;
  settings.setAutoStartServer(checked);
}

const customPinEnabled = ref(settings.getCustomPinEnabled());
const customPinDraft = ref(settings.getCustomPin());
const sendTargetOptions = computed(() => {
  uiLang.value;
  return [
    { label: t('app_only'), value: 0 },
    { label: t('web_only'), value: 1 },
    { label: t('both'), value: 2 },
  ];
});
const sendTargetIndex = ref(settings.getSendTargetIndex());
const rememberClientConnection = ref(settings.getRememberClientConnection());
const lanDiscover = ref(settings.getLanDiscover());
const lanAuto = ref(settings.getLanDiscoverAuto());
const lanPause = ref(settings.getLanDiscoverPause());
const lanAnnounce = ref(settings.getLanDiscoverAnnounce());
const lanFollow = ref(settings.getLanDiscoverPortFollow());
const lanPort = ref(settings.getLanDiscoverPort());
const lanPeers = ref([]);
const lanPaused = ref(false);
const lanBindError = ref("");
/** 客户端等待允许时，设备按钮上常驻的核对码。 */
const authSasByHost = ref({});
/** 正在等授权的地址。再点同一台只取消，界面立刻去掉「等待」。 */
const authBusyHost = ref("");
let authOp = 0;
const authPending = ref([]);
const aliveClients = ref([]);
const showOnlinePanel = ref(false);
const showSettings = ref(false);
const maxClients = ref(settings.getMaxClients());
const draftLanDiscover = ref(settings.getLanDiscover());
const draftLanAuto = ref(settings.getLanDiscoverAuto());
const draftLanPause = ref(settings.getLanDiscoverPause());
const draftLanAnnounce = ref(settings.getLanDiscoverAnnounce());
const draftLanFollow = ref(settings.getLanDiscoverPortFollow());
const draftLanPort = ref(settings.getLanDiscoverPort());
const sessionFocus = ref("auth");
const authIndex = ref(0);
const clientIndex = ref(0);
const webIndex = ref(0);
const draftMaxClients = ref(settings.getMaxClients());
const draftAuthRate = ref(settings.getAuthRatePerMin());
const draftAuthCool = ref(settings.getAuthCooldownSec());
const draftBlacklistItems = ref([]);
const draftBlacklistInput = ref("");
const draftBlacklistEditing = ref("");
const draftBlacklistVisible = computed(() =>
  draftBlacklistItems.value.filter((ip) => ip !== draftBlacklistEditing.value)
);
const settingsPage = ref("general");
let langSnap = "zh";
let langCommitted = false;
function chooseLang(lang) {
  const next = lang === "en" ? "en" : "zh";
  settings.setUiLang(next);
  applyUiLang(next);
}
const draftWebExclusive = ref(settings.getWebAppExclusive());
const draftWebBounce = ref(settings.getWebBounceEnabled());
const draftWebBounceBase = ref(settings.getWebBounceBase());
const draftPinRotate = ref(settings.getAppPinRotate());
function readPinRotateDraft() {
  const sec = settings.getAppPinRotateSec();
  const unit = settings.getAppPinRotateUnit();
  if (unit === "min" && sec >= 60 && sec % 60 === 0) {
    return { amount: sec / 60, unit: "min" };
  }
  return { amount: sec, unit: "sec" };
}
const pinDraft0 = readPinRotateDraft();
const draftPinRotateAmount = ref(pinDraft0.amount);
const draftPinUnit = ref(pinDraft0.unit);
const draftShortCode = ref(settings.getWebShortCodeEnabled());
const draftShortRotate = ref(settings.getWebShortCodeRotate());
function readShortRotateDraft() {
  const sec = settings.getWebShortCodeRotateSec();
  const unit = settings.getWebShortCodeRotateUnit();
  if (unit === "min" && sec >= 60 && sec % 60 === 0) {
    return { amount: sec / 60, unit: "min" };
  }
  return { amount: sec, unit: "sec" };
}
const shortDraft0 = readShortRotateDraft();
const draftShortRotateAmount = ref(shortDraft0.amount);
const draftShortUnit = ref(shortDraft0.unit);
const draftPinSync = ref(settings.getAppPinRotateSyncWeb());
const webShortText = ref("");
const draftWebBlacklistItems = ref([]);
const draftWebBlacklistInput = ref("");
const draftWebBlacklistEditing = ref("");
const draftWebBlacklistVisible = computed(() =>
  draftWebBlacklistItems.value.filter((ip) => ip !== draftWebBlacklistEditing.value)
);
const lanPeerLabel = computed(() => {
  if (lanPaused.value) {
    return t('connected_discovery_is_paused');
  }
  if (lanBindError.value) {
    return user(lanBindError.value);
  }
  if (lanPeers.value.length) {
    return t('lan_devices_click_to_ask_for_access');
  }
  if (lanProbing.value || lanAuto.value) {
    return t('looking_no_other_textsend_yet');
  }
  return t('manual_tap_probe_for_one_pass');
});

/** 和电脑端 / 安卓一样：探测进行中标题前一颗灯慢慢亮灭。手动模式没在扫时不亮。 */
const lanProbing = ref(false);
const showLanProbe = computed(() =>
  !!lanDiscover.value && !lanAuto.value && !lanPaused.value && !lanBindError.value
);

const lanPeerIdCounts = computed(() => {
  const counts = {};
  for (const p of lanPeers.value) {
    const id = p && p.idKey ? String(p.idKey) : "";
    if (!id) {
      continue;
    }
    counts[id] = (counts[id] || 0) + 1;
  }
  return counts;
});

function lanPeerSameDevice(p) {
  const id = p && p.idKey ? String(p.idKey) : "";
  return !!(id && (lanPeerIdCounts.value[id] || 0) > 1);
}

function lanPeerText(p) {
  const base = `${p.name ? p.name + "  " : ""}${p.host}:${p.tcpPort}`;
  return lanPeerSameDevice(p) ? `${base}  ` + t('maybe_the_same_device') : base;
}

function lanPeerTitle(p) {
  const sas = authSasByHost.value[p.host];
  if (sas) {
    return t('check_code') + sas + t('click_again_to_cancel_2');
  }
  if (lanPeerSameDevice(p)) {
    return t('same_instance_id_likely_one_process_on_s');
  }
  return t('click_to_ask_for_access_without_a_pin_an');
}

const pushLanState = () => {
  if (typeof window.syncLanDiscover !== "function") {
    return;
  }
  const connected = !!(mbStore.isConnected || mbStore.connectedCount > 0);
  const advertisePort = mbStore.serverMode && mbStore.isServerStart ? Number(tsStore.portNumber) || 0 : 0;
  const snap = window.syncLanDiscover({
    connected,
    connectedCount: mbStore.connectedCount,
    advertisePort,
    udpPort: lanPort.value,
  });
  lanPaused.value = !!(snap && snap.paused);
  lanBindError.value = snap && snap.bindError ? String(snap.bindError) : "";
  lanPeers.value = snap && Array.isArray(snap.peers) ? snap.peers : [];
  lanAuto.value = snap && typeof snap.auto === "boolean" ? snap.auto : settings.getLanDiscoverAuto();
  lanProbing.value = !!(snap && snap.probing);
  if (settings.getLanDiscoverPortFollow()) {
    lanPort.value = settings.getLanDiscoverPort();
    lanFollow.value = true;
  }
  if (typeof window.listLanAuthPending === "function") {
    const next = window.listLanAuthPending() || [];
    if (!authPending.value.length && next.length) {
      sessionFocus.value = "auth";
      showOnlinePanel.value = true;
      window.$message && window.$message.info("有授权请求");
    }
    authPending.value = next;
    if (authIndex.value >= next.length) {
      authIndex.value = 0;
    }
  }
  if (typeof window.listAliveClients === "function" && mbStore.serverMode && mbStore.isServerStart) {
    aliveClients.value = window.listAliveClients() || [];
    if (clientIndex.value >= aliveClients.value.length) {
      clientIndex.value = 0;
    }
  } else {
    aliveClients.value = [];
  }
};

const onDraftWebExclusive = (checked) => {
  draftWebExclusive.value = !!checked;
};

const onDraftWebBounce = (checked) => {
  draftWebBounce.value = !!checked;
};

const onDraftPinRotate = (checked) => {
  if (checked && customPinEnabled.value) {
    window.$message && window.$message.error("固定 PIN 开着时不能周期更换");
    draftPinRotate.value = false;
    return;
  }
  draftPinRotate.value = !!checked;
};

function pinRotateError(amount, minutes) {
  if (!Number.isInteger(amount)) {
    return "请填写整数间隔";
  }
  if (minutes) {
    if (amount < 1) {
      return "间隔最低 1 分钟，不足 1 分钟请改用秒";
    }
    if (amount > 30) {
      return "间隔最高 30 分钟";
    }
    return "";
  }
  if (amount < 10) {
    return "间隔最低 10 秒";
  }
  if (amount > 1800) {
    return "间隔最高 30 分钟（1800 秒）";
  }
  return "";
}

function setPinUnit(next) {
  if (next === draftPinUnit.value) {
    return;
  }
  const n = Number(draftPinRotateAmount.value);
  if (!Number.isInteger(n)) {
    window.$message && window.$message.error("请先填写整数");
    return;
  }
  if (draftPinUnit.value === "sec" && next === "min") {
    if (n >= 60 && n % 60 === 0 && n / 60 <= 30) {
      draftPinRotateAmount.value = n / 60;
    } else if (n < 1 || n > 30) {
      window.$message && window.$message.error(n > 30 ? "换成分钟须是整分，或先改成 1–30" : "请先改成 1–30 再换成分钟");
      return;
    }
  } else if (draftPinUnit.value === "min" && next === "sec") {
    if (n < 1 || n > 30) {
      window.$message && window.$message.error("分钟须为 1–30 的整数");
      return;
    }
    draftPinRotateAmount.value = n * 60;
  }
  draftPinUnit.value = next;
  if (draftPinSync.value) {
    draftShortRotateAmount.value = draftPinRotateAmount.value;
    draftShortUnit.value = draftPinUnit.value;
  }
}

const onDraftShortCode = (checked) => {
  draftShortCode.value = !!checked;
  if (!checked) {
    draftShortRotate.value = false;
  }
};

const onDraftShortRotate = (checked) => {
  draftShortRotate.value = !!checked && draftShortCode.value;
};

const onDraftPinSync = (checked) => {
  draftPinSync.value = !!checked && !customPinEnabled.value;
  if (draftPinSync.value) {
    draftShortRotateAmount.value = draftPinRotateAmount.value;
    draftShortUnit.value = draftPinUnit.value;
  } else {
    const stored = readShortRotateDraft();
    draftShortRotateAmount.value = stored.amount;
    draftShortUnit.value = stored.unit;
  }
};

function setShortUnit(next) {
  if (draftPinSync.value || next === draftShortUnit.value) {
    return;
  }
  const n = Number(draftShortRotateAmount.value);
  if (!Number.isInteger(n)) {
    window.$message && window.$message.error("请先填写整数");
    return;
  }
  if (draftShortUnit.value === "sec" && next === "min") {
    if (n >= 60 && n % 60 === 0 && n / 60 <= 30) {
      draftShortRotateAmount.value = n / 60;
    } else if (n < 1 || n > 30) {
      window.$message && window.$message.error(n > 30 ? "换成分钟须是整分，或先改成 1–30" : "请先改成 1–30 再换成分钟");
      return;
    }
  } else if (draftShortUnit.value === "min" && next === "sec") {
    if (n < 1 || n > 30) {
      window.$message && window.$message.error("分钟须为 1–30 的整数");
      return;
    }
    draftShortRotateAmount.value = n * 60;
  }
  draftShortUnit.value = next;
}

const onDraftLanDiscover = (checked) => {
  draftLanDiscover.value = !!checked;
};

const probeLanOnce = () => {
  if (typeof window.probeLanDiscover === "function") {
    window.probeLanDiscover();
  }
  pushLanState();
};

const onDraftLanPause = (checked) => {
  draftLanPause.value = !!checked;
};

const onDraftLanAnnounce = (checked) => {
  draftLanAnnounce.value = !!checked;
};

const onDraftLanFollow = (checked) => {
  draftLanFollow.value = !!checked;
  if (checked) {
    draftLanPort.value = Number(tsStore.portNumber) || settings.getSavedListenPort();
  }
};

const openSettings = () => {
  settingsPage.value = "general";
  langSnap = settings.getUiLang();
  langCommitted = false;
  applyUiLang(langSnap);
  draftWebExclusive.value = settings.getWebAppExclusive();
  draftWebBounce.value = settings.getWebBounceEnabled();
  draftWebBounceBase.value = settings.getWebBounceBase();
  draftPinRotate.value = settings.getAppPinRotate() && !customPinEnabled.value;
  const pinDraft = readPinRotateDraft();
  draftPinRotateAmount.value = pinDraft.amount;
  draftPinUnit.value = pinDraft.unit;
  draftPinSync.value = settings.getAppPinRotateSyncWeb() && !customPinEnabled.value;
  draftShortCode.value = settings.getWebShortCodeEnabled();
  draftShortRotate.value = settings.getWebShortCodeRotate();
  const shortDraft = readShortRotateDraft();
  draftShortRotateAmount.value = draftPinSync.value ? pinDraft.amount : shortDraft.amount;
  draftShortUnit.value = draftPinSync.value ? pinDraft.unit : shortDraft.unit;
  draftLanDiscover.value = settings.getLanDiscover();
  draftLanAuto.value = settings.getLanDiscoverAuto();
  draftLanPause.value = settings.getLanDiscoverPause();
  draftLanAnnounce.value = settings.getLanDiscoverAnnounce();
  draftLanFollow.value = settings.getLanDiscoverPortFollow();
  draftLanPort.value = settings.getLanDiscoverPort();
  draftMaxClients.value = settings.getMaxClients();
  draftAuthRate.value = settings.getAuthRatePerMin();
  draftAuthCool.value = settings.getAuthCooldownSec();
  const bl = String(settings.getAuthBlacklistText() || "")
    .split(/[,;\s]+/)
    .map((s) => normalizeBlacklistHost(s))
    .filter(Boolean);
  draftBlacklistItems.value = [...new Set(bl)];
  draftBlacklistInput.value = "";
  draftBlacklistEditing.value = "";
  const wbl = String(settings.getWebBlacklistText() || "")
    .split(/[,;\s]+/)
    .map((s) => normalizeBlacklistHost(s))
    .filter(Boolean);
  draftWebBlacklistItems.value = [...new Set(wbl)];
  draftWebBlacklistInput.value = "";
  draftWebBlacklistEditing.value = "";
  showSettings.value = true;
};

function normalizeBlacklistHost(raw) {
  let h = String(raw || "").trim();
  if (h.startsWith("[") && h.endsWith("]") && h.length > 2) {
    h = h.slice(1, -1);
  }
  if (h.length > 7 && h.slice(0, 7).toLowerCase() === "::ffff:") {
    h = h.slice(7);
  }
  return h.toLowerCase();
}

function commitBlacklistInput() {
  const next = normalizeBlacklistHost(draftBlacklistInput.value);
  if (!next) {
    draftBlacklistEditing.value = "";
    draftBlacklistInput.value = "";
    return;
  }
  const edit = draftBlacklistEditing.value;
  let list = draftBlacklistItems.value.filter((ip) => ip !== edit && ip !== next);
  list.push(next);
  draftBlacklistItems.value = list;
  draftBlacklistEditing.value = "";
  draftBlacklistInput.value = "";
}

function startBlacklistEdit(ip) {
  draftBlacklistEditing.value = ip;
  draftBlacklistInput.value = ip;
}

function removeBlacklistItem(ip) {
  draftBlacklistItems.value = draftBlacklistItems.value.filter((x) => x !== ip);
  if (draftBlacklistEditing.value === ip) {
    draftBlacklistEditing.value = "";
    draftBlacklistInput.value = "";
  }
}

function commitWebBlacklistInput() {
  const next = normalizeBlacklistHost(draftWebBlacklistInput.value);
  if (!next) {
    draftWebBlacklistEditing.value = "";
    draftWebBlacklistInput.value = "";
    return;
  }
  const edit = draftWebBlacklistEditing.value;
  let list = draftWebBlacklistItems.value.filter((ip) => ip !== edit && ip !== next);
  list.push(next);
  draftWebBlacklistItems.value = list;
  draftWebBlacklistEditing.value = "";
  draftWebBlacklistInput.value = "";
}

function startWebBlacklistEdit(ip) {
  draftWebBlacklistEditing.value = ip;
  draftWebBlacklistInput.value = ip;
}

function removeWebBlacklistItem(ip) {
  draftWebBlacklistItems.value = draftWebBlacklistItems.value.filter((x) => x !== ip);
  if (draftWebBlacklistEditing.value === ip) {
    draftWebBlacklistEditing.value = "";
    draftWebBlacklistInput.value = "";
  }
}

const saveSettings = () => {
  const bounceBase = settings.expandWebBounceBase(draftWebBounceBase.value);
  if (bounceBase == null) {
    window.$message && window.$message.error("跳转页地址无效");
    return;
  }
  if (draftWebBounce.value && !bounceBase) {
    window.$message && window.$message.error("请填写跳转页地址");
    return;
  }
  const pinRaw = draftPinRotateAmount.value;
  const pinAmount = pinRaw == null || pinRaw === "" ? NaN : Number(pinRaw);
  const pinMinutes = draftPinUnit.value === "min";
  const pinWhy = pinRotateError(pinAmount, pinMinutes);
  if (pinWhy) {
    window.$message && window.$message.error(pinWhy);
    return;
  }
  const pinSec = pinMinutes ? pinAmount * 60 : pinAmount;
  let shortSec = 0;
  let shortMinutes = false;
  if (!draftPinSync.value) {
    const shortRaw = draftShortRotateAmount.value;
    const shortAmount = shortRaw == null || shortRaw === "" ? NaN : Number(shortRaw);
    shortMinutes = draftShortUnit.value === "min";
    const shortWhy = pinRotateError(shortAmount, shortMinutes);
    if (draftShortCode.value && shortWhy) {
      window.$message && window.$message.error(shortWhy);
      return;
    }
    if (!shortWhy) {
      shortSec = shortMinutes ? shortAmount * 60 : shortAmount;
    }
  }
  if (draftPinRotate.value && customPinEnabled.value) {
    draftPinRotate.value = false;
    window.$message && window.$message.info("固定 PIN 开着，已关掉 PIN 周期更换");
  }
  if (customPinEnabled.value) {
    draftPinSync.value = false;
  }
  const portN = Number(draftLanPort.value);
  if (!draftLanFollow.value && (!Number.isFinite(portN) || portN < 1 || portN > 65535)) {
    window.$message && window.$message.error("探测端口须为 1–65535");
    return;
  }
  const turnExclusive = !!draftWebExclusive.value && !settings.getWebAppExclusive();
  settings.setWebAppExclusive(!!draftWebExclusive.value);
  const storedBounce = settings.setWebBounceBase(bounceBase);
  if (storedBounce === false) {
    window.$message && window.$message.error("跳转页地址无效");
    return;
  }
  draftWebBounceBase.value = storedBounce || "";
  settings.setWebBounceEnabled(!!draftWebBounce.value && !!storedBounce);
  settings.setAppPinRotate(!!draftPinRotate.value);
  if (!settings.setAppPinRotateSec(pinSec)) {
    window.$message && window.$message.error("间隔须为 10–1800 秒");
    return;
  }
  settings.setAppPinRotateUnit(pinMinutes ? "min" : "sec");
  settings.setAppPinRotateSyncWeb(!!draftPinSync.value);
  settings.setWebShortCodeEnabled(!!draftShortCode.value);
  settings.setWebShortCodeRotate(!!draftShortCode.value && !!draftShortRotate.value);
  if (!draftPinSync.value && shortSec >= 10) {
    if (!settings.setWebShortCodeRotateSec(shortSec)) {
      window.$message && window.$message.error("短码间隔须为 10–1800 秒");
      return;
    }
    settings.setWebShortCodeRotateUnit(shortMinutes ? "min" : "sec");
  }
  settings.setLanDiscoverAnnounce(!!draftLanAnnounce.value);
  settings.setLanDiscoverPortFollow(!!draftLanFollow.value);
  if (!draftLanFollow.value && !settings.setLanDiscoverPort(portN) && draftLanDiscover.value) {
    window.$message && window.$message.error("探测端口须为 1–65535");
    return;
  }
  if (!settings.setMaxClients(draftMaxClients.value)) {
    window.$message && window.$message.error("右键上限须为 1–64");
    return;
  }
  if (!settings.setAuthRatePerMin(draftAuthRate.value)) {
    window.$message && window.$message.error("授权限流须为 1–60");
    return;
  }
  if (!settings.setAuthCooldownSec(draftAuthCool.value)) {
    window.$message && window.$message.error("冷却秒数须为 0–86400");
    return;
  }
  commitBlacklistInput();
  settings.setAuthBlacklistText(draftBlacklistItems.value.join("\n"));
  commitWebBlacklistInput();
  settings.setWebBlacklistText(draftWebBlacklistItems.value.join("\n"));
  settings.setLanDiscoverPause(!!draftLanPause.value);
  settings.setLanDiscoverAuto(draftLanAuto.value !== false);
  settings.setLanDiscover(!!draftLanDiscover.value);
  lanAnnounce.value = settings.getLanDiscoverAnnounce();
  lanFollow.value = settings.getLanDiscoverPortFollow();
  lanDiscover.value = settings.getLanDiscover();
  lanAuto.value = settings.getLanDiscoverAuto();
  lanPause.value = settings.getLanDiscoverPause();
  lanPort.value = settings.getLanDiscoverPort();
  maxClients.value = settings.getMaxClients();
  if (turnExclusive && mbStore.isServerStart && webRunning.value) {
    if (typeof window.stopWebBridge === "function") {
      window.stopWebBridge();
    }
    refreshWebUi();
    window.$message && window.$message.info("已互斥：关掉了兼容模式");
  }
  // 保存后立刻套用：开/关探测、限流/冷却/黑名单；已开服则热更新人数上限
  if (typeof window.applyLanSettingsNow === "function") {
    const connected = !!(mbStore.isConnected || mbStore.connectedCount > 0);
    const advertisePort = mbStore.serverMode && mbStore.isServerStart ? Number(tsStore.portNumber) || 0 : 0;
    window.applyLanSettingsNow({
      connected,
      connectedCount: mbStore.connectedCount,
      advertisePort,
      udpPort: lanPort.value,
    });
  }
  if (mbStore.isServerStart) {
    mbStore.maxConnections = maxClients.value;
  }
  langCommitted = true;
  showSettings.value = false;
  pushLanState();
  refreshWebUi();
  window.$message && window.$message.success(t('settings_saved'));
};

const resetSettings = () => {
  if (typeof window.resetTextsendSettings !== "function") {
    return;
  }
  if (!window.confirm("探测、授权、端口、固定 PIN、跳转页、记住的连接都会回到默认。正在运行的服务不中断，端口下次启动再生效。")) {
    return;
  }
  window.resetTextsendSettings();
  langCommitted = true;
  applyUiLang("zh");
  autoStartServer.value = settings.getAutoStartServer();
  customPinEnabled.value = settings.getCustomPinEnabled();
  customPinDraft.value = settings.getCustomPin();
  sendTargetIndex.value = settings.getSendTargetIndex();
  rememberClientConnection.value = settings.getRememberClientConnection();
  lanDiscover.value = settings.getLanDiscover();
  lanAuto.value = settings.getLanDiscoverAuto();
  lanPause.value = settings.getLanDiscoverPause();
  lanAnnounce.value = settings.getLanDiscoverAnnounce();
  lanFollow.value = settings.getLanDiscoverPortFollow();
  lanPort.value = settings.getLanDiscoverPort();
  maxClients.value = settings.getMaxClients();
  tsStore.setPortNumberValue(settings.getSavedListenPort());
  showSettings.value = false;
  pushLanState();
  refreshWebUi();
  window.$message && window.$message.success("已恢复默认设置");
};

const onSendTargetChange = (v) => {
  const n = v === 1 || v === 2 ? v : 0;
  sendTargetIndex.value = n;
  settings.setSendTargetIndex(n);
};

function onSessionKey(e) {
  if (!showOnlinePanel.value) {
    return;
  }
  const authOk = authPending.value.length > 0;
  const clientsOk = aliveClients.value.length > 0;
  const webOk = webHosts.value.length > 0;
  if (!authOk && !clientsOk && !webOk) {
    return;
  }
  let which = sessionFocus.value;
  if (which === "auth" && !authOk) {
    which = clientsOk ? "clients" : "web";
  } else if (which === "clients" && !clientsOk) {
    which = webOk ? "web" : "auth";
  } else if (which === "web" && !webOk) {
    which = clientsOk ? "clients" : "auth";
  }
  const typing = e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA" || e.target.isContentEditable);
  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    if (typing) {
      return;
    }
    const list = which === "auth" ? authPending.value : (which === "web" ? webHosts.value : aliveClients.value);
    const idx = which === "auth" ? authIndex : (which === "web" ? webIndex : clientIndex);
    if (!list.length) {
      return;
    }
    const step = e.key === "ArrowDown" ? 1 : list.length - 1;
    idx.value = (idx.value + step) % list.length;
    sessionFocus.value = which;
    e.preventDefault();
    return;
  }
  if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) {
    return;
  }
  const key = String(e.key || "").toLowerCase();
  if ((key === "y" || key === "n") && which === "auth") {
    const row = authPending.value[authIndex.value];
    if (!row) {
      return;
    }
    e.preventDefault();
    onAuthDecide(row.host, key === "y" ? "allow" : "deny");
    return;
  }
  if (key === "b") {
    e.preventDefault();
    if (which === "auth") {
      const row = authPending.value[authIndex.value];
      if (row) {
        onAuthDecide(row.host, "blacklist");
      }
    } else if (which === "web") {
      const host = webHosts.value[webIndex.value];
      if (host != null) {
        onBlacklistWeb(webIndex.value, host);
      }
    } else {
      const row = aliveClients.value[clientIndex.value];
      if (row) {
        onBlacklistClient(row.host);
      }
    }
    return;
  }
  if (key === "k") {
    if (which === "clients") {
      const row = aliveClients.value[clientIndex.value];
      if (!row) {
        return;
      }
      e.preventDefault();
      onKick(row.host);
    } else if (which === "web") {
      const host = webHosts.value[webIndex.value];
      if (host == null) {
        return;
      }
      e.preventDefault();
      onKickWeb(webIndex.value, host);
    }
  }
}

const openOnlineDialog = () => {
  refreshWebUi();
  if (authPending.value.length) {
    sessionFocus.value = "auth";
  } else if (aliveClients.value.length) {
    sessionFocus.value = "clients";
  } else if (webHosts.value.length) {
    sessionFocus.value = "web";
  } else {
    sessionFocus.value = "auth";
  }
  showOnlinePanel.value = true;
};

const onBlacklistClient = (host) => {
  const h = String(host || "").trim();
  if (h && typeof window.getAuthBlacklistText === "function" && typeof window.setAuthBlacklistText === "function") {
    const next = normalizeBlacklistHost(h);
    const list = String(window.getAuthBlacklistText() || "")
      .split(/[,;\s]+/)
      .map((s) => normalizeBlacklistHost(s))
      .filter(Boolean);
    if (next && !list.includes(next)) {
      list.push(next);
      window.setAuthBlacklistText(list.join("\n"));
    }
  }
  onKick(h);
  window.$message && window.$message.success("已拉黑并踢下线 " + h);
};

const onAuthDecide = (host, action) => {
  if (typeof window.decideLanAuth !== "function") {
    return;
  }
  const r = window.decideLanAuth(host, action);
  pushLanState();
  if (!r || !r.ok) {
    return;
  }
  if (r.action === "allow") {
    const tip = r.sas ? ("已允许 " + (r.name || host) + "（" + r.sas + "）") : ("已允许 " + (r.name || host));
    window.$message && window.$message.success(tip);
  } else if (r.action === "blacklist") {
    window.$message && window.$message.success("已拉黑 " + (r.name || host));
  } else {
    window.$message && window.$message.info("已拒绝 " + (r.name || host));
  }
};

const onAuthDenyAll = () => {
  if (typeof window.denyAllLanAuth === "function") {
    window.denyAllLanAuth();
  }
  pushLanState();
  window.$message && window.$message.info("已全部拒绝");
};

const onKick = (host) => {
  if (typeof window.kickClientHost === "function" && window.kickClientHost(host)) {
    window.$message && window.$message.success("已踢下线 " + host);
  }
  pushLanState();
};

const onKickAll = () => {
  if (typeof window.kickAllClients === "function") {
    window.kickAllClients();
  }
  pushLanState();
  window.$message && window.$message.success("已全部踢下线");
};

const onLanDiscoverChange = (checked) => {
  lanDiscover.value = !!checked;
  settings.setLanDiscover(checked);
  pushLanState();
};

const onLanPauseChange = (checked) => {
  lanPause.value = !!checked;
  settings.setLanDiscoverPause(checked);
  pushLanState();
};

const onLanPortChange = (value) => {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 1 || n > 65535) {
    window.$message && window.$message.error("探测端口须为 1–65535");
    lanPort.value = settings.getLanDiscoverPort();
    return;
  }
  lanPort.value = n;
  settings.setLanDiscoverPort(n);
  pushLanState();
};

const applyLanPeer = async (peer) => {
  if (!peer || mbStore.serverMode || mbStore.isConnected) {
    return;
  }
  const cur = String(tsStore.inputText || "").trim();
  const first = cur.split(/\r?\n/, 1)[0].trim();
  let key = "";
  const m = first.match(/\/k(\S+)/);
  if (m && m[1] && m[1].length >= 8) {
    key = m[1];
  } else if (settings.getRememberClientConnection()) {
    const saved = settings.formatSavedClientRaw();
    const sm = String(saved || "").match(/\/k(\S+)/);
    if (sm) {
      key = sm[1];
    }
  }
  const host = String(peer.host).includes(":") ? "[" + peer.host + "]" : peer.host;
  if (key) {
    tsStore.setInputValueSync("ts://" + host + ":" + peer.tcpPort + "/k" + key);
    window.$message && window.$message.success("正在连接 " + host);
    mbStore.clientStart(tsStore.inputText);
    return;
  }
  if (!lanDiscover.value) {
    window.$message && window.$message.error("请先打开局域网探测");
    return;
  }
  if (typeof window.requestLanAuthConnect !== "function") {
    window.$message && window.$message.error("当前版本不支持临时授权");
    return;
  }
  const hostKey = String(peer.host || "");
  if (authBusyHost.value && authBusyHost.value === hostKey) {
    authOp += 1;
    if (typeof window.cancelLanAuth === "function") {
      window.cancelLanAuth();
    }
    clearAuthWait(hostKey);
    window.$message && window.$message.info("已取消授权申请");
    return;
  }
  if (authBusyHost.value) {
    window.$message && window.$message.info("正在等另一台授权");
    return;
  }
  const op = ++authOp;
  authBusyHost.value = hostKey;
  window.$message && window.$message.info("正在请求授权…");
  try {
    const uri = await window.requestLanAuthConnect(peer.host, peer.tcpPort, (code) => {
      if (op !== authOp || !code) {
        return;
      }
      authSasByHost.value = { ...authSasByHost.value, [hostKey]: String(code) };
    });
    if (op !== authOp) {
      return;
    }
    clearAuthWait(hostKey);
    tsStore.setInputValueSync(uri);
    window.$message && window.$message.success("已获授权，正在连接");
    mbStore.clientStart(uri);
  } catch (e) {
    if (op !== authOp) {
      return;
    }
    clearAuthWait(hostKey);
    const msg = String(e && e.message ? e.message : e);
    if (e && (e.code === "cancelled" || msg.indexOf("已取消") >= 0)) {
      window.$message && window.$message.info("已取消授权申请");
    } else {
      window.$message && window.$message.error(msg);
    }
  }
};

function clearAuthWait(hostKey) {
  if (authBusyHost.value === hostKey) {
    authBusyHost.value = "";
  }
  if (!hostKey || !authSasByHost.value[hostKey]) {
    return;
  }
  const next = { ...authSasByHost.value };
  delete next[hostKey];
  authSasByHost.value = next;
}

const onRememberClientChange = (checked) => {
  rememberClientConnection.value = !!checked;
  settings.setRememberClientConnection(checked);
};

const prefillClientConnection = () => {
  if (mbStore.serverMode || mbStore.isConnected) {
    return;
  }
  settings.prefillClientConnectionIfNeeded((raw) => tsStore.setInputValueSync(raw));
};

const onlyPinDigits = (value) => !value || /^\d*$/.test(value);

const onCustomPinEnabledChange = (checked) => {
  if (checked && !settings.isValidPin(customPinDraft.value)) {
    window.$message && window.$message.error("请先输入 8 位数字，再勾选固定 PIN");
    customPinEnabled.value = false;
    return;
  }
  customPinEnabled.value = !!checked;
  settings.setCustomPinEnabled(checked);
};

const onCustomPinBlur = () => {
  const pin = String(customPinDraft.value || "").trim();
  if (pin && !settings.isValidPin(pin)) {
    window.$message && window.$message.error("PIN 须为 8 位数字");
    customPinDraft.value = settings.getCustomPin();
    return;
  }
  customPinDraft.value = pin;
  settings.setCustomPin(pin);
};
/**
 * 启动按钮事件
 * @param {*} oneClient 仅允许一个客户端连接
 */
const lanuchBtnEvent = (oneClient = true) => {
  // 如果是服务端模式
  if (mbStore.serverMode) {
    // 如果服务启动状态
    if (mbStore.isServerStart) {
      mbStore.serverStop();
    } else {
      if (oneClient) {
        mbStore.serverStart(tsStore.portNumber, 1);
      } else {
        mbStore.serverStart(tsStore.portNumber, settings.getMaxClients());
      }
    }
  } else {
    // 客户端模式
    // 如果是连接状态
    if (mbStore.isConnected) {
      // 断开链接
      mbStore.clientStop();
    } else {
      mbStore.clientStart(tsStore.inputText);
    }
  }
}


/**
 * 下面是按钮事件
 */
const btnLaunch = () => {
  lanuchBtnEvent(true);
}
const btnLaunchContextMenu = () => {
  lanuchBtnEvent(false);
}
const showWeb = ref(false);
const webWay = ref("B");
const webPort = ref(54301);
const webRunning = ref(false);
const webActiveWay = ref("");
const webUrl = ref("");
const webQrNote = ref("");
const webViaBounce = ref(false);
const webQr = ref("");
const webListeners = ref(0);
const webHosts = ref([]);

const webSessionUp = () => mbStore.serverMode
  && typeof window.webBridgeHasSession === "function"
  && window.webBridgeHasSession();

const currentRoute = () => {
  if (typeof window.routeSend === "function") {
    return window.routeSend();
  }
  return {
    app: !!mbStore.isConnected,
    web: webSessionUp(),
    block: null,
  };
};

const canDeliver = () => {
  if (!mbStore.serverMode) {
    return !!mbStore.isConnected;
  }
  const r = currentRoute();
  return !r.block && !!(r.app || r.web);
};

const showSessionBtns = computed(() =>
  mbStore.serverMode && (mbStore.isServerStart || webRunning.value)
);

const onlineCount = computed(() => aliveClients.value.length + webListeners.value);

const onlineCap = computed(() => {
  if (!mbStore.isServerStart || webListeners.value > 0 || mbStore.maxConnections <= 1) {
    return "";
  }
  return " / " + mbStore.maxConnections;
});

const onlineBtnText = computed(() => {
  const pending = authPending.value.length;
  const online = onlineCount.value;
  if (online === 0 && pending === 0 && !mbStore.isServerStart && !webRunning.value) {
    return t('online_2');
  }
  if (pending > 0) {
    return t('pending_2') + pending + t('online_3') + online;
  }
  return t('online_4') + online;
});

const readWebActiveWay = (running) => {
  if (!running || typeof window.webBridgeWay !== "function") {
    return "";
  }
  const w = window.webBridgeWay();
  return w === "A" || w === "B" || w === "C" ? w : "";
};

const webBrief = computed(() => {
  if (!webRunning.value) {
    return "";
  }
  const way = webActiveWay.value || "?";
  const p = typeof window.webBridgePort === "function" ? Number(window.webBridgePort()) : 0;
  const port = Number.isFinite(p) && p > 0 ? p : webPort.value;
  const sess = typeof window.webBridgeHasSession === "function" && window.webBridgeHasSession();
  if (!sess) {
    return "Web " + way + " :" + port + t('expired');
  }
  return "Web " + way + " :" + port + " ×" + webListeners.value;
});

const webPowerLabel = computed(() => {
  if (!webRunning.value) {
    return t('start');
  }
  if (webActiveWay.value && webActiveWay.value !== webWay.value) {
    return t('switch_to') + webWay.value;
  }
  return t('stop');
});

const sendCurrentText = async () => {
  const text = tsStore.inputText;
  if (!text || !String(text).trim()) {
    return;
  }
  if (!mbStore.serverMode) {
    if (!mbStore.isConnected) {
      return;
    }
    window.clientSend(text);
    if (tsStore.inputText === text) {
      tsStore.setInputValueSync("");
    }
    return;
  }
  const route = currentRoute();
  if (route.block) {
    window.$message && window.$message.error(route.block);
    return;
  }
  if (!route.app && !route.web) {
    window.$message && window.$message.error("没有已连接的客户端");
    return;
  }
  let delivered = 0;
  if (route.app) {
    try {
      const n = Number(await window.serverSend(text)) || 0;
      if (n > 0) {
        delivered += n;
      }
    } catch (e) {
      /* 网页桥还能发 */
    }
  }
  if (route.web && typeof window.webPushText === "function") {
    const w = Number(window.webPushText(text)) || 0;
    if (w > 0) {
      delivered++;
    } else if (delivered === 0 && w < 0) {
      window.$message && window.$message.error("文字超过 64KB");
      return;
    }
  }
  if (delivered > 0) {
    if (tsStore.inputText === text) {
      tsStore.setInputValueSync("");
    }
  } else {
    window.$message && window.$message.error(route.block || (webSessionUp() ? "兼容模式会话已过期" : "没有已连接的客户端"));
  }
}

const sendSmart = async () => {
  if (pastePreview.value) {
    await sendPastePreview();
    return;
  }
  if (queueItems.value.length) {
    if (!canDeliver()) {
      window.$message.error("尚未连接，无法发送");
      return;
    }
    if (fileBusy.value) {
      return;
    }
    try {
      await window.sendFileQueue();
      pollFile();
    } catch (err) {
      window.$message.error(String(err && err.message ? err.message : err));
    }
    return;
  }
  const text = tsStore.inputText;
  if (!text || !String(text).trim()) {
    window.$message && window.$message.info("请输入文字，或添加待发文件后再发送");
    return;
  }
  sendCurrentText();
}

const onInputKeydown = (e) => {
  if (pastePreview.value && e.key === "Backspace" && !e.ctrlKey && !e.metaKey && !e.altKey) {
    e.preventDefault();
    clearPastePreview();
    return;
  }
  if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
    e.preventDefault();
    sendSmart();
  }
}

const btnChangeMode = () => {
  if (mbStore.disableChangeModeBtn) {
    console.log("按钮已禁用。");
    return;
  }
  const toClient = mbStore.serverMode;
  mbStore.changeServerMode();
  if (toClient) {
    prefillClientConnection();
  } else {
    tsStore.setInputValueSync("");
  }
}
const openAndroidGithub = () => openExternalUrl(ANDROID_DOWNLOAD.github);
const openAndroidGitee = () => openExternalUrl(ANDROID_DOWNLOAD.gitee);

const hoverDownloadQr = ref(null);
const downloadQrSrc = ref({ github: "", gitee: "" });

const ensureDownloadQr = (key) => {
  const url = ANDROID_DOWNLOAD[key];
  if (!url || downloadQrSrc.value[key]) {
    return;
  }
  ensureLinkQrImg(url, (src) => {
    if (src && !downloadQrSrc.value[key]) {
      downloadQrSrc.value = { ...downloadQrSrc.value, [key]: src };
    }
  });
};

const preloadDownloadQrs = () => {
  ensureDownloadQr("github");
  ensureDownloadQr("gitee");
};

const onDownloadHover = (key) => {
  hoverDownloadQr.value = key;
  ensureDownloadQr(key);
};

const onDownloadLeave = () => {
  hoverDownloadQr.value = null;
};

const labelColon = computed(() => (uiLang.value === "en" ? ": " : "："));

const btnHelp = () => {
  showHelp.value = true;
  preloadDownloadQrs();
}

const refreshQr = () => {
  qrStore.refreshServerQr(tsStore.ipAddr, tsStore.portNumber);
}

window.__textsendRefreshQr = refreshQr;

const fileStat = ref({ items: [], busy: false, progress: null, event: null });
const dragging = ref(false);
let dragDepth = 0;
let lastEventSeq = 0;
let fileTimer = null;
let lanTimer = null;

const queueItems = computed(() => fileStat.value.items || []);
const fileBusy = computed(() => !!fileStat.value.busy);
const canCancel = computed(() => fileBusy.value || !!(fileStat.value.progress && fileStat.value.progress.incoming));
const canClearQueue = computed(() => queueItems.value.length > 0 && !fileBusy.value);

const progressLabel = computed(() => {
  const p = fileStat.value.progress;
  if (!p) {
    return queueItems.value.length ? t('queued_2') + queueItems.value.length : "";
  }
  const pct = p.total > 0 ? Math.min(100, Math.round(p.done * 100 / p.total)) : 0;
  const xy = p.of > 1 ? `${p.seq}/${p.of} ` : "";
  const dir = p.incoming ? t('in') : t('out');
  if (p.phase === "awaiting") {
    return `${dir} ${xy}${p.name} ` + t('waiting_for_the_other_side');
  }
  const spd = formatSpeed(p.speed);
  return `${dir} ${xy}${p.name} ${pct}% ${spd}`;
});
const progressTitle = computed(() => progressLabel.value);
const progressPct = computed(() => {
  const p = fileStat.value.progress;
  if (!p || !p.total) {
    return 0;
  }
  const raw = Math.min(100, Math.round(p.done * 100 / p.total));
  if (p.phase !== "awaiting" && raw >= 100) {
    return 99;
  }
  return raw;
});

const formatSpeed = (n) => {
  const v = Number(n) || 0;
  if (v <= 0) {
    return "";
  }
  if (v < 1024) {
    return `${Math.round(v)} B/s`;
  }
  if (v < 1024 * 1024) {
    return `${(v / 1024).toFixed(1)} KB/s`;
  }
  return `${(v / 1024 / 1024).toFixed(1)} MB/s`;
};

const webHint = computed(() => {
  if (webWay.value === "A") {
    return t('plain_text_scan_token_cannot_run_with_b_');
  }
  if (webWay.value === "C") {
    return t('https_body_still_encrypted_root_cert_is_');
  }
  return t('encrypted_body_cannot_run_with_a_or_c');
});

const webState = computed(() => {
  if (!webRunning.value) {
    return t('not_running_ts_is_unchanged');
  }
  const active = webActiveWay.value || webWay.value;
  const port = (typeof window.webBridgePort === "function" && window.webBridgePort()) || webPort.value;
  if (active !== webWay.value) {
    return t('running') + active + " (:" + port + t('starting_here_stops_it');
  }
  if (!webUrl.value) {
    if (webQrNote.value) {
      return webQrNote.value;
    }
    return t('web_2') + active + "  0.0.0.0:" + port + t('session_expired');
  }
  const via = webViaBounce.value ? t('qr_uses_bounce_page') : "";
  return t('web_2') + active + "  0.0.0.0:" + port + t('browsers') + webListeners.value + via;
});

const webQrEmpty = computed(() => webQrNote.value || t('not_running_ts_is_unchanged'));

const onWebPort = (value) => {
  const n = Number(value);
  if (Number.isFinite(n) && n >= 1 && n <= 65535) {
    webPort.value = n;
  }
};

const syncHeaderNav = () => {
  headerWebRunning.value = !!webRunning.value;
  headerWebVisible.value = !!(mbStore.serverMode || webRunning.value);
  headerWebBrief.value = webBrief.value || "";
};

const refreshWebUi = () => {
  const running = typeof window.webBridgeRunning === "function" && !!window.webBridgeRunning();
  webRunning.value = running;
  webActiveWay.value = readWebActiveWay(running);
  syncHeaderNav();
  const hosts = running && typeof window.webBridgeListeners === "function" ? window.webBridgeListeners() : [];
  webHosts.value = Array.isArray(hosts) ? hosts.slice() : [];
  webListeners.value = webHosts.value.length;
  if (webIndex.value >= webHosts.value.length) {
    webIndex.value = 0;
  }
  if (!showWeb.value && !running) {
    return;
  }
  const host = tsStore.ipAddr || "127.0.0.1";
  const lan = running && typeof window.webBridgePageUrl === "function" ? (window.webBridgePageUrl(host) || "") : "";
  let url = lan;
  let note = "";
  if (lan && typeof window.webBouncePageUrl === "function") {
    const bounced = window.webBouncePageUrl(host) || "";
    if (bounced) {
      url = bounced;
    } else {
      url = "";
      note = user((typeof window.webBounceBlocked === "function" && window.webBounceBlocked()) || "跳转页地址无效");
    }
  }
  webQrNote.value = note;
  webViaBounce.value = !!(lan && url && url !== lan);
  webShortText.value = user(typeof window.webShortCodeText === "function" ? (window.webShortCodeText() || "") : "");
  if (url !== webUrl.value) {
    webUrl.value = url;
    webQr.value = "";
    if (url) {
      ensureLinkQrImg(url, (src) => {
        if (webUrl.value === url) {
          webQr.value = src || "";
        }
      });
    }
  }
};

const selectWebWay = (mark) => {
  webWay.value = mark === "A" || mark === "C" ? mark : "B";
};

const onKickWeb = (index, host) => {
  if (typeof window.webBridgeDropListener === "function") {
    window.webBridgeDropListener(index, host);
  }
  refreshWebUi();
};

const onBlacklistWeb = (index, host) => {
  if (typeof window.addWebBlacklist === "function") {
    window.addWebBlacklist(host);
  } else {
    onKickWeb(index, host);
  }
  refreshWebUi();
  window.$message && window.$message.success("已拉黑 " + host);
};

const onKickWebAll = () => {
  if (typeof window.webBridgeDropAllListeners === "function") {
    window.webBridgeDropAllListeners();
  }
  refreshWebUi();
  window.$message && window.$message.success("已断开全部浏览器");
};

const openWebBridge = () => {
  if (typeof window.webBridgeRunning === "function" && window.webBridgeRunning()) {
    const w = window.webBridgeWay && window.webBridgeWay();
    const p = window.webBridgePort && window.webBridgePort();
    if (w === "A" || w === "B" || w === "C") {
      webWay.value = w;
    }
    if (p >= 1 && p <= 65535) {
      webPort.value = p;
    }
  }
  showWeb.value = true;
  refreshWebUi();
};

const toggleWebBridge = async () => {
  const active = webActiveWay.value;
  if (webRunning.value && active && active === webWay.value) {
    if (typeof window.stopWebBridge === "function") {
      await window.stopWebBridge();
    }
    refreshWebUi();
    return;
  }
  const p = Number(webPort.value);
  if (!Number.isInteger(p) || p < 1 || p > 65535) {
    window.$message && window.$message.error("端口无效");
    return;
  }
  const r = await window.startWebBridge(p, webWay.value);
  if (!r || r.ok === false) {
    window.$message && window.$message.error(String(r && r.err ? r.err : r || "启动失败"));
  } else {
    if (r.stoppedApp) {
      mbStore.setServerStop();
      qrStore.setQrImgDefaultValue();
      window.$message && window.$message.success("已互斥：关掉了 App 服务");
    } else if (active && active !== webWay.value) {
      window.$message && window.$message.success("已切到 " + webWay.value + "，请重新扫码");
    }
  }
  refreshWebUi();
};

const copyWebShort = () => {
  const text = webShortText.value || "";
  const m = text.match(/\d{8}/);
  if (!m) {
    return;
  }
  if (typeof window.copyText === "function") {
    window.copyText(m[0]);
  }
  window.$message && window.$message.success("已复制网页短码");
};

const copyWebLink = () => {
  if (!webUrl.value) {
    window.$message && window.$message.info("先启动，再复制链接");
    return;
  }
  if (typeof window.copyText === "function") {
    window.copyText(webUrl.value);
  }
  window.$message && window.$message.success("已复制链接");
};

const openWebLink = () => {
  if (!webUrl.value) {
    window.$message && window.$message.info("先启动，再打开链接");
    return;
  }
  openExternalUrl(webUrl.value);
};

const revealWebCa = () => {
  const runningC = webRunning.value && typeof window.webBridgeWay === "function" && window.webBridgeWay() === "C";
  if (!runningC) {
    window.$message && window.$message.info("先用 C 档启动");
    return;
  }
  const p = typeof window.webBridgeRevealCa === "function" ? window.webBridgeRevealCa() : "";
  if (!p) {
    window.$message && window.$message.error("还没有根证书");
    return;
  }
  if (typeof window.copyText === "function") {
    window.copyText(p);
  }
  window.$message && window.$message.success("根证书：" + p);
};

const refreshWeb = () => {
  if (!webRunning.value || typeof window.refreshWebSession !== "function") {
    window.$message && window.$message.info("先启动");
    return;
  }
  window.refreshWebSession();
  webUrl.value = "";
  refreshWebUi();
  window.$message && window.$message.success("已换一套会话，请重新扫码");
};

const pollFile = () => {
  refreshWebUi();
  if (mbStore.isServerStart && typeof window.getPin === "function") {
    const pin = window.getPin() || "";
    if (pin && pin !== qrStore.pin) {
      qrStore.setPin(pin);
    }
    const left = typeof window.getPinRemainSec === "function" ? Number(window.getPinRemainSec()) : -1;
    qrStore.setPinRemain(Number.isFinite(left) ? left : -1);
  } else if (qrStore.pinRemain !== -1) {
    qrStore.setPinRemain(-1);
  }
  if (typeof window.getFileStat !== "function") {
    return;
  }
  const s = window.getFileStat();
  fileStat.value = s || { items: [], busy: false, progress: null };
  const ev = s && s.event;
  if (ev && ev.seq && ev.seq !== lastEventSeq) {
    lastEventSeq = ev.seq;
    if (ev.text) {
      if (ev.type === "err") {
        window.$message.error(ev.text);
      } else {
        window.$message.success(ev.text);
      }
    }
  }
};

const btnPickFiles = async (e) => {
  try {
    if (e && e.shiftKey) {
      await window.pickAndAddFolders();
    } else {
      await window.pickAndAddFiles();
    }
    pollFile();
  } catch (err) {
    window.$message.error(String(err && err.message ? err.message : err));
  }
};
const btnPickFolders = async () => {
  try {
    await window.pickAndAddFolders();
    pollFile();
  } catch (err) {
    window.$message.error(String(err && err.message ? err.message : err));
  }
};
const btnCancelFile = () => {
  window.cancelFileTransfer();
  pollFile();
};
const btnClearQueue = () => {
  if (fileBusy.value) {
    return;
  }
  window.clearFileQueue();
  pollFile();
};
const btnRemove = (id) => {
  window.removeQueued([id]);
  pollFile();
};
const btnOpenInbox = () => {
  const dir = window.openInboxDir();
  if (dir) {
    window.$message.success(dir);
  }
};
const onDragEnter = () => {
  dragDepth++;
  dragging.value = true;
};
const onDragLeave = () => {
  dragDepth = Math.max(0, dragDepth - 1);
  if (!dragDepth) {
    dragging.value = false;
  }
};
const pastePreview = ref(null);
const showPasteBig = ref(false);
const pasteBigSrc = ref("");

const hasSendPayload = computed(() => {
  if (pastePreview.value) {
    return true;
  }
  if (queueItems.value.length) {
    return true;
  }
  const t = tsStore.inputText;
  return !!(t && String(t).trim());
});

/** 依赖连接态 / 发到 / 待发内容，避免按钮状态卡住 */
const canSendNow = computed(() => {
  void webRunning.value;
  void webListeners.value;
  void sendTargetIndex.value;
  void mbStore.isConnected;
  void mbStore.connectedCount;
  void mbStore.isServerStart;
  void aliveClients.value.length;
  void hasSendPayload.value;
  return hasSendPayload.value && canDeliver();
});

const pasteSizeText = computed(() => {
  const p = pastePreview.value;
  if (!p) {
    return "";
  }
  return p.width && p.height ? `${p.width}×${p.height}` : "";
});
const pasteBigTitle = computed(() => pasteSizeText.value ? t('picture_2') + pasteSizeText.value : t('picture_3'));

const clearPastePreview = () => {
  pastePreview.value = null;
  showPasteBig.value = false;
  pasteBigSrc.value = "";
};

const setPastePreview = (clip) => {
  if (!clip || !clip.path) {
    return;
  }
  pastePreview.value = clip;
  if (window.$message) {
    window.$message.success("图片已放入输入区，点发送才传");
  }
};

const onPaste = (e) => {
  const clip = window.readClipboardImage && window.readClipboardImage();
  if (clip && clip.path) {
    if (e) {
      e.preventDefault();
    }
    setPastePreview(clip);
  }
};

const showPasteLarge = () => {
  const p = pastePreview.value;
  if (!p || !p.path) {
    return;
  }
  const src = (window.readImageDataUrl && window.readImageDataUrl(p.path)) || p.thumb || "";
  if (!src) {
    window.$message.error("无法打开大图");
    return;
  }
  pasteBigSrc.value = src;
  showPasteBig.value = true;
};

const sendPastePreview = async () => {
  const p = pastePreview.value;
  if (!p || !p.path) {
    return;
  }
  if (!canDeliver()) {
    window.$message.error("未连接");
    return;
  }
  try {
    await window.sendPasteImage(p.path);
    clearPastePreview();
    pollFile();
  } catch (err) {
    window.$message.error(String(err && err.message ? err.message : err));
  }
};

const renderIpOption = ({ node, option }) => {
  return h("div", { title: option.value, class: "ip-option" }, [node]);
};
const renderIpLabel = (option) => {
  return h("span", { title: option && option.value }, option && option.label);
};

const onDragOver = () => {};
const onDrop = (e) => {
  dragDepth = 0;
  dragging.value = false;
  const paths = js.pathsFromDataTransfer(e.dataTransfer);
  if (!paths.length) {
    window.$message && window.$message.error("读不到拖入文件的路径");
    return;
  }
  const n = window.addDroppedPaths(paths);
  pollFile();
  if (!n) {
    window.$message && window.$message.error("没有可加入的文件");
  }
};

const applyPendingTsUri = async (uri) => {
  const raw = String(uri || "").trim();
  if (!raw) {
    return;
  }
  try {
    if (mbStore.isConnected && !mbStore.serverMode) {
      await mbStore.clientStop();
    }
    if (mbStore.serverMode && mbStore.isServerStart) {
      await mbStore.serverStop();
    }
    if (mbStore.serverMode) {
      mbStore.changeServerMode();
    }
    tsStore.setInputValueSync(raw);
    window.$message && window.$message.success("已识别连接串，正在连接…");
    mbStore.clientStart(raw);
  } catch (e) {
    window.$message && window.$message.error(String(e && e.message ? e.message : e));
  }
};

const onPendingTsUriEvent = (ev) => {
  const uri = ev && ev.detail ? String(ev.detail) : "";
  if (uri) {
    applyPendingTsUri(uri);
    if (typeof window.consumePendingTsUri === "function") {
      window.consumePendingTsUri();
    }
  }
};

const tryConsumePendingTsUri = () => {
  if (typeof window.consumePendingTsUri !== "function") {
    return;
  }
  const uri = window.consumePendingTsUri();
  if (uri) {
    applyPendingTsUri(uri);
  }
};

watch(showSettings, (open) => {
  if (!open && !langCommitted) {
    settings.setUiLang(langSnap);
    applyUiLang(langSnap);
  }
});

onMounted(() => {
  applyUiLang(settings.getUiLang());
  syncHeaderNav();
  pollFile();
  pushLanState();
  fileTimer = setInterval(pollFile, 250);
  lanTimer = setInterval(() => {
    pushLanState();
    if (mbStore.serverMode || webRunning.value || showWeb.value || showOnlinePanel.value) {
      refreshWebUi();
    }
  }, 1000);
  window.addEventListener("textsend-pending-uri", onPendingTsUriEvent);
  window.addEventListener("keydown", onSessionKey);
  const hasPendingUri = typeof window.peekPendingTsUri === "function" && !!window.peekPendingTsUri();
  // 稍后再取：等界面就绪；有连接串时本轮不自动开服
  setTimeout(tryConsumePendingTsUri, 80);
  if (!hasPendingUri && !autoStartLaunched && mbStore.serverMode && autoStartServer.value && !mbStore.isServerStart) {
    autoStartLaunched = true;
    mbStore.serverStart(tsStore.portNumber, 1);
  }
});
onUnmounted(() => {
  headerWebVisible.value = false;
  headerWebRunning.value = false;
  headerWebBrief.value = "";
  window.removeEventListener("textsend-pending-uri", onPendingTsUriEvent);
  window.removeEventListener("keydown", onSessionKey);
  if (fileTimer) {
    clearInterval(fileTimer);
    fileTimer = null;
  }
  if (lanTimer) {
    clearInterval(lanTimer);
    lanTimer = null;
  }
  if (typeof window.stopLanDiscover === "function") {
    window.stopLanDiscover();
  }
});

watch([draftPinRotateAmount, draftPinUnit], () => {
  if (!draftPinSync.value) {
    return;
  }
  draftShortRotateAmount.value = draftPinRotateAmount.value;
  draftShortUnit.value = draftPinUnit.value;
});

watch(
  () => [mbStore.isConnected, mbStore.connectedCount, mbStore.isServerStart, mbStore.serverMode, tsStore.portNumber],
  () => {
    syncHeaderNav();
    pushLanState();
  }
);

watch(() => [tsStore.ipAddr, tsStore.portNumber], (now, prev) => {
  if (!mbStore.isServerStart || !qrStore.pskB64 || !tsStore.ipAddr) {
    return;
  }
  if (prev && now[0] === prev[0] && now[1] === prev[1]) {
    return;
  }
  refreshQr();
});

/**
 *  定义变量 
 */
// const emit = defineEmits(['']);
// 文本框输入的文字
let inputText = computed(() => tsStore.inputText);
let isLoading = computed(() => tsStore.isLoading);
// IP列表
let ipAddrList = computed(() => tsStore.ipAddrList);
// IP地址
let ipAddr = computed(() => tsStore.ipAddr);
// 默认端口
let portNumber = computed(() => tsStore.portNumber);
// 是否显示About / 帮助
let showHelp = ref(false);
const helpText = computed(() => helpBody(mbStore.version));
// 文本框默认字
let placeholder = computed(() => {
  uiLang.value;
  const raw = tsStore.getInputTextPlaceholder;
  if (raw && raw.indexOf("粘贴") === 0) {
    return t('paste_ts_placeholder');
  }
  return t('type_a_message');
});
let launchBtnText = computed(() => {
  uiLang.value;
  const raw = tsStore.getLaunchBtnText;
  if (raw === "停止") return t('stop');
  if (raw === "断开") return t('disconnect_3');
  if (raw === "连接") return t('connect');
  return t('start');
});
let changeModeBtnText = computed(() => {
  uiLang.value;
  return t('switch');
});
// 按钮状态
let changeModeBtnStat = computed(() => mbStore.getDisableChangeModeBtn);

// 初始化（preload 未就绪时不要拖垮整块 UI）
try {
  updateIpAddrList();
  tsStore.setPortNumberValue(settings.getSavedListenPort());
  tsStore.setIpAddrValue(settings.resolveListenIp(tsStore.ipAddrList));
} catch (e) {
  console.error("Init IP list failed:", e);
}
</script>


<style scoped lang="less">
.textsend-component {
  height: 100%;
  width: 100%;
  display: flex;
  flex-direction: column;
  min-height: 0;
  position: relative;
}

.file-panel {
  flex: 0 0 auto;
  padding: 6px 8px 0;
  box-sizing: border-box;
}

.file-toolbar {
  display: flex;
  align-items: center;
  gap: 6px;
}

.toolbar-side {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 6px;
}

.online-btn {
  margin-left: auto;
}

.online-btn + .toolbar-side {
  margin-left: 0;
}

.web-bar-btn {
  max-width: 168px;
}

.web-bar-btn :deep(.n-button__content) {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.online-section + .online-section {
  margin-top: 12px;
  padding-top: 10px;
  border-top: 1px solid var(--ts-line);
}

.online-section-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--ts-ink);
  margin-bottom: 4px;
}

.session-card {
  width: min(480px, 92vw);
}

.web-card {
  width: min(420px, 92vw);
}

.web-ways {
  display: flex;
  gap: 6px;
}

.web-chip {
  flex: 1;
  height: 32px;
  border-radius: 10px;
  border: 1.5px solid var(--ts-accent);
  background: transparent;
  color: var(--ts-accent);
  cursor: pointer;
  font-size: 13px;
}

.web-chip.on {
  background: var(--ts-accent);
  color: #fff;
}

.pin-unit {
  display: inline-flex;
  align-items: center;
  flex: 0 0 auto;
  gap: 6px;
  margin-left: auto;
}

.pin-unit .web-chip {
  flex: none;
  width: auto;
  min-width: 40px;
  height: 28px;
  padding: 0 10px;
  white-space: nowrap;
  box-sizing: border-box;
  line-height: 1;
}

.pin-unit .web-chip:disabled {
  opacity: 0.45;
  cursor: default;
}

.pin-unit :deep(.n-input-number) {
  width: 88px;
}

.web-hint {
  margin: 8px 0;
  font-size: 12px;
  line-height: 1.45;
  color: var(--ts-muted);
}

.web-port {
  width: 100%;
  margin-bottom: 8px;
}

.web-go {
  width: 100%;
}

.web-side {
  margin-top: 8px;
}

.web-short {
  display: block;
  width: 100%;
  margin: 6px 0 0;
  padding: 6px 8px;
  border: 0;
  background: transparent;
  color: var(--ts-accent, #18a058);
  font-size: 13px;
  font-variant-numeric: tabular-nums;
  text-align: left;
  cursor: pointer;
}

.web-state {
  margin-top: 8px;
  font-size: 12px;
  color: var(--ts-ink);
}

.web-actions {
  display: flex;
  gap: 6px;
  margin-top: 8px;
}

.web-qr {
  display: block;
  width: 196px;
  height: 196px;
  margin: 10px auto 0;
  object-fit: contain;
  background: #fff;
}

.web-qr--empty {
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  color: var(--ts-muted);
  text-align: center;
  padding: 12px;
  box-sizing: border-box;
}

.session-empty {
  font-size: 13px;
  color: var(--ts-muted);
  padding: 8px 0 4px;
}

.file-meter {
  margin-top: 8px;
}

.file-meter-text {
  margin-top: 4px;
  font-size: 12px;
  color: var(--ts-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.file-queue {
  margin-top: 8px;
  max-height: 96px;
  overflow: auto;
  border: 1px solid var(--ts-line);
  border-radius: 8px;
  background: var(--ts-chip);
  padding: 4px;
}

.file-queue-head {
  display: flex;
  align-items: center;
  padding: 2px 8px 4px;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.02em;
  color: var(--ts-muted);
}

.file-row {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 26px;
  padding: 3px 8px;
  border-radius: 6px;
  font-size: 12px;
  color: var(--ts-ink);
}

.file-row:hover {
  background: rgba(0, 0, 0, 0.04);
}

.file-row--busy {
  background: color-mix(in srgb, var(--ts-accent) 10%, transparent);
  color: var(--ts-accent);
}

.file-name {
  flex: 1 1 auto;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.row-x {
  flex: 0 0 auto;
  width: 22px;
  height: 22px;
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: var(--ts-muted);
  cursor: pointer;
  font-size: 16px;
  line-height: 22px;
  padding: 0;
  text-align: center;
}

.row-x:hover:not(:disabled) {
  background: rgba(0, 0, 0, 0.06);
  color: var(--ts-danger);
}

.row-x:disabled {
  opacity: 0.35;
  cursor: default;
}

.drop-mask {
  position: absolute;
  inset: 8px;
  border: 1.5px dashed var(--ts-accent);
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.92);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 14px;
  color: var(--ts-ink);
  pointer-events: none;
  z-index: 3;
}

.input {
  flex: 1 1 auto;
  min-height: 0;

  .input-padding-div {
    padding: 6px 8px;
    box-sizing: border-box;
    height: 100%;
    display: flex;
    flex-direction: column;
    min-height: 0;
  }

  .input-div {
    flex: 1 1 auto;
    min-height: 0;
    height: auto;
  }

  .input-textarea {
    height: 100%;
    font-size: 14px;
  }

  :deep(.n-input) {
    height: 100%;
  }

  :deep(.n-input-wrapper) {
    height: 100%;
  }

  :deep(textarea.n-input__textarea-el) {
    height: 100% !important;
  }
}

.control-panel {
  width: 100%;
  flex: 0 0 auto;
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 0 8px 6px;
  box-sizing: border-box;
}

.control-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}

.control-row--secondary {
  justify-content: flex-start;
}

.control-row-left {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  flex: 1 1 auto;
  min-width: 0;
  margin-right: auto;
}

.launch-btn {
  flex: 0 0 auto;
}

.ip-wrap {
  flex: 1 1 auto;
  min-width: 120px;

  :deep(.n-select) {
    width: 100%;
  }

  :deep(.n-base-selection-label),
  :deep(.n-base-selection-input) {
    overflow: hidden;
    text-overflow: ellipsis;
  }
}

.port-wrap {
  flex: 0 0 96px;
  width: 96px;
  display: flex;
  align-items: center;

  :deep(.n-input-number) {
    width: 100%;
  }
}

.auto-start-chk {
  flex: 0 0 auto;
  white-space: nowrap;
  font-size: 12px;
}

.remember-client-chk {
  flex: 0 0 auto;
  white-space: nowrap;
  font-size: 12px;
}

.custom-pin-chk {
  flex: 0 0 auto;
  white-space: nowrap;
  font-size: 12px;
}

.custom-pin-input {
  flex: 1 1 108px;
  min-width: 108px;
  max-width: 160px;

  :deep(.n-input) {
    width: 100%;
  }

  :deep(.n-input__input-el) {
    font-variant-numeric: tabular-nums;
    letter-spacing: 0.05em;
  }
}

.send-target-label {
  flex: 0 0 auto;
  font-size: 12px;
  color: #555;
  white-space: nowrap;
}

.send-target-select {
  flex: 0 0 112px;
  width: 112px;
}

.control-row :deep(.n-button) {
  flex: 0 0 auto;
}

.help-card {
  width: min(520px, 92vw);
}

.help-scroll {
  max-height: min(640px, 76vh);
  overflow: auto;
}

.about-in-help {
  margin-top: 16px;
  padding-top: 12px;
  border-top: 1px solid var(--ts-line);
}

.about-in-help-title {
  font-size: 14px;
  font-weight: 650;
  margin-bottom: 6px;
}

.settings-card {
  max-height: min(720px, 88vh);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.settings-card :deep(.n-card-header) {
  flex: 0 0 auto;
  align-items: center;
}

.settings-card :deep(.n-card__content) {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  min-height: 0;
  flex: 1 1 auto;
}

.help-text {
  margin: 0;
  white-space: pre-wrap;
  font-family: inherit;
  font-size: 13px;
  line-height: 1.55;
}

.about-modal :deep(.n-card) {
  width: max-content;
  max-width: min(300px, 92vw);
}

.about-modal :deep(.n-card__content) {
  padding-top: 4px;
}

.about-card {
  width: max-content;
}

.about-line {
  font-size: 13px;
  line-height: 1.65;
  white-space: nowrap;
}

.about-download {
  margin-top: 10px;
  padding-top: 8px;
  border-top: 1px solid var(--ts-line);
}

.about-download-title {
  font-size: 12px;
  color: var(--ts-muted);
  margin-bottom: 8px;
}

.about-download-note {
  margin-top: 6px;
  font-size: 11px;
  color: var(--ts-muted);
}

.about-download-links {
  display: flex;
  flex-direction: row;
  align-items: flex-start;
  gap: 12px;
}

.about-link-wrap {
  position: relative;
  flex: 0 0 auto;
}

.about-link {
  display: inline-block;
  border: 1px solid var(--ts-line);
  background: var(--ts-chip);
  color: var(--ts-accent);
  border-radius: 6px;
  padding: 5px 16px;
  font-size: 13px;
  line-height: 1.2;
  cursor: pointer;
  white-space: nowrap;
}

.about-link:hover {
  border-color: var(--ts-accent);
}

.about-qr-pop {
  position: absolute;
  left: 50%;
  bottom: calc(100% + 6px);
  transform: translateX(-50%);
  z-index: 20;
  width: 96px;
  padding: 6px;
  box-sizing: border-box;
  background: #fff;
  border: 1px solid var(--ts-line);
  border-radius: 8px;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1);
  pointer-events: none;
  overflow: hidden;
}

.about-qr-img {
  display: block;
  width: 80px !important;
  height: 80px !important;
  max-width: 80px;
  max-height: 80px;
  object-fit: contain;
  background: #fff;
}

.about-qr-hint {
  display: block;
  margin-top: 2px;
  font-size: 10px;
  line-height: 1.2;
  color: var(--ts-muted);
  text-align: center;
  white-space: nowrap;
}

.paste-preview {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
  padding: 6px 8px;
  border: 1px solid var(--ts-line);
  border-radius: 8px;
  background: var(--ts-surface);
}

.paste-thumb {
  width: 48px;
  height: 48px;
  object-fit: contain;
  border-radius: 4px;
  cursor: pointer;
  background: #f3f4f6;
}

.paste-meta {
  flex: 1 1 auto;
  min-width: 0;
  font-size: 13px;
}

.paste-hint {
  margin-top: 2px;
  font-size: 12px;
  color: var(--ts-muted);
}

.paste-clear {
  border: 0;
  background: none;
  color: var(--ts-muted);
  cursor: pointer;
  font-size: 18px;
  line-height: 1;
  padding: 0 2px;
}

.paste-clear:hover {
  color: var(--ts-danger);
}

.paste-big-card {
  width: min(720px, 92vw);
  max-height: 85vh;
}

.paste-big-img {
  display: block;
  max-width: 100%;
  max-height: 70vh;
  margin: 0 auto;
  object-fit: contain;
}

.ip-option {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.lan-peers {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
  padding: 0 2px 6px;
}

.lan-peers-title {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
}

.lan-probe-light {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: #3d7eff;
  flex: 0 0 auto;
  animation: lan-probe-breath 1.7s ease-in-out infinite;
}

@keyframes lan-probe-breath {
  0%,
  100% {
    opacity: 0.15;
  }
  50% {
    opacity: 1;
  }
}

.lan-probe-btn {
  margin-left: auto;
  border: 1px solid rgba(0, 0, 0, 0.16);
  background: transparent;
  border-radius: 6px;
  padding: 2px 10px;
  font-size: 12px;
  line-height: 20px;
  cursor: pointer;
  color: inherit;
}

.lan-peers-label {
  font-size: 12px;
  color: var(--ts-muted);
}

.lan-peer {
  border: 1px solid var(--ts-line);
  background: var(--ts-surface);
  color: inherit;
  border-radius: 999px;
  padding: 2px 8px;
  font-size: 12px;
  cursor: pointer;
  display: inline-flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  text-align: left;
}

.lan-peer--sas {
  border-radius: 6px;
  padding: 4px 8px;
}

.lan-peer-sas {
  font-size: 11px;
  color: var(--ts-muted);
  font-weight: normal;
}

.lan-peer--entry {
  border-radius: 6px;
}

.auth-panel {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 4px 0 2px;
}

.auth-row {
  display: flex;
  align-items: center;
  gap: 8px;
  justify-content: space-between;
  padding: 4px;
}

.auth-name {
  flex: 1;
  min-width: 0;
}

.auth-host {
  font-size: 12px;
  color: var(--ts-muted);
}

.auth-actions {
  display: flex;
  flex: 0 0 auto;
  gap: 6px;
}

.auth-row--on {
  outline: 1px solid #3b6cff;
  border-radius: 4px;
}

.auth-keys {
  font-size: 11px;
  color: var(--ts-muted);
  padding: 0 2px 2px;
}

.auth-btn {
  border: 1px solid var(--ts-line);
  background: var(--ts-chip);
  border-radius: 6px;
  padding: 2px 8px;
  font-size: 12px;
  cursor: pointer;
}

.auth-btn--all {
  align-self: flex-end;
}

.settings-form {
  display: flex;
  flex-direction: column;
  min-height: 0;
  flex: 1 1 auto;
  gap: 0;
}

.settings-tabs {
  flex: 0 0 auto;
  display: flex;
  gap: 3px;
  margin-bottom: 10px;
  padding: 2px;
  background: var(--ts-chip);
  border: 1px solid var(--ts-line);
  border-radius: 8px;
  box-shadow: 0 1px 0 rgba(0, 0, 0, 0.04);
}

.settings-tabs .web-chip {
  height: 22px;
  border-radius: 6px;
  border-color: transparent;
  background: transparent;
  color: inherit;
  font-size: 11px;
  font-weight: 500;
  line-height: 1;
}

.settings-tabs .web-chip.on {
  background: var(--ts-accent);
  color: #fff;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.16);
}

.settings-body {
  flex: 1 1 auto;
  min-height: 0;
  overflow: auto;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.settings-page {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 8px;
}

.settings-page :deep(.n-checkbox) {
  display: flex;
  align-items: center;
  min-height: 28px;
  margin: 0;
  white-space: normal;
}

.settings-row {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  flex-wrap: wrap;
  gap: 8px 12px;
  font-size: 13px;
}

.settings-row :deep(.n-input-number) {
  width: 88px;
}

.settings-bounce :deep(.n-input) {
  flex: 1;
  min-width: 0;
}

.settings-bl-title {
  font-size: 13px;
  margin-bottom: 6px;
}

.settings-bl-list {
  display: flex;
  flex-direction: column;
  height: 140px;
  overflow-x: hidden;
  overflow-y: auto;
  margin-bottom: 6px;
  border: 1px solid var(--ts-line);
  background: var(--ts-surface);
  box-sizing: border-box;
}

.settings-bl-empty {
  font-size: 12px;
  color: var(--ts-muted);
  padding: 6px 10px;
}

.settings-bl-row {
  display: flex;
  align-items: center;
  width: 100%;
  min-height: 28px;
  box-sizing: border-box;
  border-bottom: 1px solid var(--ts-line);
}

.settings-bl-ip {
  flex: 1;
  min-width: 0;
  text-align: left;
  border: 0;
  background: transparent;
  color: inherit;
  padding: 4px 10px;
  font-size: 12px;
  cursor: pointer;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
}

.settings-bl-del {
  flex: 0 0 36px;
  align-self: stretch;
  border: 0;
  background: transparent;
  color: inherit;
  padding: 0;
  cursor: pointer;
  font-size: 16px;
  line-height: 1;
}

.settings-bl-tip {
  font-size: 11px;
  color: var(--ts-muted);
  margin-top: 4px;
}

.settings-hint {
  font-size: 12px;
  color: var(--ts-muted);
  line-height: 1.45;
}

.settings-note {
  margin: -4px 0 2px;
  font-size: 11px;
  line-height: 1.45;
  color: var(--ts-muted);
}

.settings-actions {
  display: flex;
  justify-content: flex-end;
  flex-wrap: nowrap;
  gap: 8px;
}

.lan-port-input {
  width: 72px;
}

.lan-on-hint {
  flex: 0 0 auto;
  font-size: 12px;
  color: var(--ts-accent, #18a058);
  white-space: nowrap;
}

.settings-form :deep(.n-checkbox) {
  align-self: flex-start;
}
</style>


