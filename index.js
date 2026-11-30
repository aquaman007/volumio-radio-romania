'use strict';

var libQ = require('kew');
var fs = require('fs');
var axios = require('axios');

var AXIOS_OPTS = { timeout: 15000, headers: { 'User-Agent': 'VolumioRadioRomania/1.0' } };
var API_SERVERS = ['de1', 'de2', 'at1', 'nl1', 'fi1'];
var COUNTRY = 'RO';
var BASE = 'rromania';

module.exports = ControllerRadioRomania;

function ControllerRadioRomania(context) {
    this.context = context;
    this.commandRouter = this.context.coreCommand;
    this.logger = this.context.logger;
}

ControllerRadioRomania.prototype.onVolumioStart = function () {
    var configFile = this.commandRouter.pluginManager.getConfigurationFile(this.context, 'config.json');
    this.config = new (require('v-conf'))();
    this.config.loadFile(configFile);
    return libQ.resolve();
};

ControllerRadioRomania.prototype.onStart = function () {
    this.mpdPlugin = this.commandRouter.pluginManager.getPlugin('music_service', 'mpd');
    this.addToBrowseSources();
    return libQ.resolve();
};

ControllerRadioRomania.prototype.onStop = function () {
    this.commandRouter.volumioRemoveToBrowseSources('Radio Romania');
    return libQ.resolve();
};

ControllerRadioRomania.prototype.getConfigurationFiles = function () {
    return ['config.json'];
};

ControllerRadioRomania.prototype.getUIConfig = function () {
    var defer = libQ.defer();
    var lang_code = this.commandRouter.sharedVars.get('language_code');
    this.commandRouter.i18nJson(__dirname + '/i18n/strings_' + lang_code + '.json',
        __dirname + '/i18n/strings_en.json',
        __dirname + '/UIConfig.json')
        .then(function (uiconf) { defer.resolve(uiconf); })
        .fail(function () { defer.reject(new Error()); });
    return defer.promise;
};

ControllerRadioRomania.prototype.addToBrowseSources = function () {
    this.commandRouter.volumioAddToBrowseSources({
        name: 'Radio Romania',
        uri: BASE,
        plugin_type: 'music_service',
        plugin_name: 'radio_romania',
        albumart: '/albumart?sourceicon=music_service/radio_romania/icon.png'
    });
};

// Try each API server in turn until one answers.
ControllerRadioRomania.prototype._apiGet = function (path, method) {
    var self = this;
    var defer = libQ.defer();
    var i = 0;
    function attempt() {
        if (i >= API_SERVERS.length) {
            defer.reject(new Error('All Radio Browser servers failed'));
            return;
        }
        var url = 'https://' + API_SERVERS[i] + '.api.radio-browser.info' + path;
        i++;
        var req = method === 'post' ? axios.post(url, null, AXIOS_OPTS) : axios.get(url, AXIOS_OPTS);
        req.then(function (res) { defer.resolve(res.data); })
           .catch(function (err) {
               self.logger.error('RadioRomania API error [' + url + ']: ' + (err && err.message));
               attempt();
           });
    }
    attempt();
    return defer.promise;
};

ControllerRadioRomania.prototype._mapStations = function (stations) {
    var items = [];
    var seen = {};
    if (!stations || !stations.length) return items;
    for (var i = 0; i < stations.length; i++) {
        var s = stations[i];
        if (!s || !s.name || !(s.url_resolved || s.url)) continue;
        var key = s.name.trim().toLowerCase();
        if (seen[key]) continue;
        seen[key] = true;
        var br = (s.bitrate && s.bitrate > 0) ? s.bitrate + ' kbps' : '';
        var info = [s.tags || '', [br, s.codec || ''].filter(Boolean).join(' ')].filter(Boolean).join(' · ');
        items.push({
            service: 'radio_romania',
            type: 'webradio',
            title: s.name.trim(),
            artist: 'Romania',
            album: info,
            albumart: s.favicon || undefined,
            icon: s.favicon ? undefined : 'fa fa-microphone',
            uri: BASE + '/station/' + s.stationuuid
        });
    }
    return items;
};

ControllerRadioRomania.prototype.handleBrowseUri = function (curUri) {
    var self = this;
    curUri = (curUri || '').replace(/^\/+/, '');
    var segments = curUri.split('/');

    if (segments[0] !== BASE) {
        return libQ.reject(new Error('Invalid URI for Radio Romania'));
    }

    if (segments.length === 1 || segments[1] === '') {
        return libQ.resolve({
            navigation: {
                prev: { uri: '/' },
                lists: [{
                    title: 'Radio Romania',
                    icon: 'fa fa-microphone',
                    availableListViews: ['list', 'grid'],
                    items: [
                        { service: 'radio_romania', type: 'folder', title: 'Top Voted', artist: '', album: '', icon: 'fa fa-star', uri: BASE + '/topvote' },
                        { service: 'radio_romania', type: 'folder', title: 'Top Clicked', artist: '', album: '', icon: 'fa fa-mouse-pointer', uri: BASE + '/topclick' }
                    ]
                }]
            }
        });
    }

    if (segments[1] === 'topvote' || segments[1] === 'topclick') {
        var order = segments[1] === 'topvote' ? 'votes' : 'clickcount';
        var title = segments[1] === 'topvote' ? 'Top Voted (Romania)' : 'Top Clicked (Romania)';
        var path = '/json/stations/search?countrycode=' + COUNTRY + '&hidebroken=true&order=' + order + '&reverse=true&limit=150';
        return self._apiGet(path).then(function (data) {
            return {
                navigation: {
                    prev: { uri: BASE },
                    lists: [{ title: title, availableListViews: ['list', 'grid'], items: self._mapStations(data) }]
                }
            };
        });
    }

    return libQ.resolve({ navigation: { prev: { uri: BASE }, lists: [] } });
};

// Volumio global search: only Romanian stations.
ControllerRadioRomania.prototype.search = function (query) {
    var self = this;
    var defer = libQ.defer();
    var val = (query && query.value ? String(query.value) : '').trim();
    if (val.length < 2) {
        defer.resolve([]);
        return defer.promise;
    }
    var path = '/json/stations/search?name=' + encodeURIComponent(val) +
        '&countrycode=' + COUNTRY + '&hidebroken=true&order=votes&reverse=true&limit=50';
    self._apiGet(path)
        .then(function (data) {
            var items = self._mapStations(data);
            if (items.length > 0) {
                defer.resolve({
                    title: 'Radio Romania',
                    icon: 'fa fa-microphone',
                    availableListViews: ['list', 'grid'],
                    items: items
                });
            } else {
                defer.resolve(null);
            }
        })
        .fail(function (err) {
            self.logger.error('RadioRomania search failed: ' + err);
            defer.resolve(null);
        });
    return defer.promise;
};

ControllerRadioRomania.prototype.explodeUri = function (uri) {
    var self = this;
    var defer = libQ.defer();
    var segments = (uri || '').replace(/^\/+/, '').split('/');
    if (segments.length === 3 && segments[0] === BASE && segments[1] === 'station') {
        var uuid = encodeURIComponent(segments[2]);
        self._apiGet('/json/stations/byuuid?uuids=' + uuid)
            .then(function (data) {
                if (data && data.length > 0) {
                    var s = data[0];
                    self._apiGet('/json/url/' + encodeURIComponent(s.stationuuid), 'post').fail(function () { });
                    defer.resolve({
                        uri: s.url_resolved || s.url,
                        service: 'mpd',
                        name: s.name,
                        title: s.name,
                        type: 'track',
                        albumart: s.favicon || '',
                        samplerate: (s.bitrate ? s.bitrate + ' kbps' : ''),
                        bitdepth: '16 bit',
                        trackType: s.codec || 'webradio',
                        channels: 2,
                        duration: 0
                    });
                } else {
                    defer.reject(new Error('Station not found'));
                }
            })
            .fail(function () { defer.reject(new Error('API error')); });
    } else {
        defer.reject(new Error('Invalid URI'));
    }
    return defer.promise;
};

ControllerRadioRomania.prototype.clearAddPlayTracks = function (tracks) {
    var self = this;
    if (!tracks || tracks.length === 0) return libQ.resolve();
    var track = Array.isArray(tracks) ? tracks[0] : tracks;
    if (!track.uri) return libQ.resolve();

    return self.explodeUri(track.uri)
        .then(function (exploded) {
            if (!exploded || !exploded.uri) return libQ.resolve();
            var streamUrl = exploded.uri;
            return self.mpdPlugin.sendMpdCommand('stop', [])
                .then(function () { return self.mpdPlugin.sendMpdCommand('clear', []); })
                .then(function () { return self.mpdPlugin.sendMpdCommand('add "' + streamUrl + '"', []); })
                .then(function () {
                    self.commandRouter.stateMachine.setConsumeUpdateService('mpd');
                    return self.mpdPlugin.sendMpdCommand('play', []);
                });
        })
        .fail(function (err) {
            self.logger.error('RadioRomania clearAddPlayTracks: ' + err);
            return libQ.reject(err);
        });
};
