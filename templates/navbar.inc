<nav class="navbar">
  <div class="navbar__inner">
    <a href="/" class="navbar__brand">
      <div class="navbar__brand-icon"><img src="favicon.png" alt="" /></div>
      CryptoWave
    </a>
    <ul class="navbar__nav">
      <li><a href="/" class="active" data-icon="home">Home</a></li>

      <li class="dropdown">
        <a href="pages/aes" data-icon="aes">Crypto <span class="dropdown__arrow">▾</span></a>
        <div class="dropdown__menu"><div class="dropdown__menu-inner">
          <a href="pages/aes" data-icon="aes">AES Encryption</a>
          <a href="pages/rsa" data-icon="rsa">RSA Encryption</a>
          <div class="dropdown__divider"></div>
          <a href="pages/des" data-icon="des">DES <span style="font-size:0.7rem;color:var(--text-muted);margin-left:4px;">Legacy</span></a>
          <a href="pages/tripledes" data-icon="tripledes">Triple DES <span style="font-size:0.7rem;color:var(--text-muted);margin-left:4px;">Legacy</span></a>
        </div></div>
      </li>

      <li class="dropdown">
        <a href="pages/sha256" data-icon="sha256">Hash <span class="dropdown__arrow">▾</span></a>
        <div class="dropdown__menu"><div class="dropdown__menu-inner">
          <a href="pages/sha256" data-icon="sha256">SHA / MD5</a>
          <a href="pages/hash#tab-hmac" data-icon="hash">HMAC</a>
          <a href="pages/bcrypt" data-icon="bcrypt">Bcrypt</a>
        </div></div>
      </li>

      <li class="dropdown">
        <a href="pages/encoding" data-icon="encoding">Encoding <span class="dropdown__arrow">▾</span></a>
        <div class="dropdown__menu"><div class="dropdown__menu-inner">
          <a href="pages/encoding" data-icon="encoding">Base64</a>
          <a href="pages/encoding#tab-hex" data-icon="hex">Hex</a>
          <a href="pages/encoding#tab-url" data-icon="url">URL Encode</a>
          <a href="pages/encoding#tab-html-ent" data-icon="html-ent">HTML Entities</a>
          <a href="pages/encoding#tab-jwt" data-icon="jwt">JWT Decoder</a>
        </div></div>
      </li>

      <li class="dropdown">
        <a href="pages/audio" data-icon="media">Media <span class="dropdown__arrow">▾</span></a>
        <div class="dropdown__menu"><div class="dropdown__menu-inner dropdown__menu-inner--cols">
          <div class="dropdown__col">
            <div class="dropdown__col-head" data-icon="audio">Audio</div>
            <div class="dropdown__col-divider"></div>
            <a href="pages/audio" data-icon="audio">Audio Converter</a>
            <a href="pages/audio-cut" data-icon="audio-cut">Audio Cutter</a>
            <a href="pages/audio-merge" data-icon="audio-merge">Audio Merger</a>
            <a href="pages/audio-volume" data-icon="audio-volume">Audio Volume</a>
            <a href="pages/audio-reverse" data-icon="audio-reverse">Audio Reverse</a>
            <a href="pages/audio-pitch" data-icon="audio-pitch">Audio Pitch</a>
            <a href="pages/mp4-to-mp3" data-icon="convert">MP4 to MP3</a>
            <a href="pages/mp4-to-wav" data-icon="convert">MP4 to WAV</a>
            <a href="pages/wav-to-mp3" data-icon="convert">WAV to MP3</a>
          </div>
          <div class="dropdown__col">
            <div class="dropdown__col-head" data-icon="video">Video</div>
            <div class="dropdown__col-divider"></div>
            <a href="pages/video" data-icon="video">Video Converter</a>
            <a href="pages/video-trim" data-icon="video-trim">Video Trimmer</a>
            <a href="pages/video-merge" data-icon="video-merge">Video Merger</a>
            <a href="pages/video-rotate" data-icon="video-rotate">Video Rotate/Flip</a>
            <a href="pages/video-speed" data-icon="video-speed">Video Speed</a>
            <a href="pages/video-loop" data-icon="video-loop">Video Loop</a>
            <a href="pages/video-volume" data-icon="video-volume">Video Volume</a>
            <a href="pages/video-crop" data-icon="video-crop">Video Crop</a>
            <a href="pages/mov-to-mp4" data-icon="convert">MOV to MP4</a>
            <a href="pages/gif-to-mp4" data-icon="convert">GIF to MP4</a>
            <a href="pages/mp4-to-gif" data-icon="convert">MP4 to GIF</a>
          </div>
        </div></div>
      </li>

      <li class="dropdown">
        <a href="pages/image" data-icon="image">Image <span class="dropdown__arrow">▾</span></a>
        <div class="dropdown__menu"><div class="dropdown__menu-inner">
          <a href="pages/image" data-icon="image">Compress</a>
          <a href="pages/image#convert" data-icon="convert">Convert Format</a>
          <a href="pages/image-to-pdf" data-icon="pdf">Image to PDF</a>
          <a href="pages/image-webp" data-icon="image-webp">Image to WebP</a>
          <a href="pages/jpg-to-png" data-icon="convert">JPG to PNG</a>
          <a href="pages/png-to-jpg" data-icon="convert">PNG to JPG</a>
          <a href="pages/webp-to-jpg" data-icon="convert">WEBP to JPG</a>
          <a href="pages/webp-to-png" data-icon="convert">WEBP to PNG</a>
          <a href="pages/jpg-to-webp" data-icon="convert">JPG to WEBP</a>
          <a href="pages/png-to-webp" data-icon="convert">PNG to WEBP</a>
        </div></div>
      </li>

      <li class="dropdown">
        <a href="pages/pdf-merge" data-icon="pdf">PDF <span class="dropdown__arrow">▾</span></a>
        <div class="dropdown__menu"><div class="dropdown__menu-inner">
          <a href="pages/pdf-merge" data-icon="pdf-merge">PDF Merger</a>
          <a href="pages/pdf-compress" data-icon="pdf">PDF Compressor</a>
          <a href="pages/pdf-split" data-icon="pdf-split">PDF Splitter</a>
          <a href="pages/pdf-images" data-icon="pdf-images">PDF to Images</a>
          <a href="pages/pdf-to-jpg" data-icon="convert">PDF to JPG</a>
          <a href="pages/pdf-to-png" data-icon="convert">PDF to PNG</a>
          <a href="pages/image-to-pdf" data-icon="pdf">Image to PDF</a>
        </div></div>
      </li>
      <li class="dropdown">
        <a href="pages/password" data-icon="tools">Tools <span class="dropdown__arrow">▾</span></a>
        <div class="dropdown__menu"><div class="dropdown__menu-inner">
          <a href="pages/password" data-icon="password">Password Generator</a>
          <a href="pages/qrcode" data-icon="qrcode">QR Code</a>
          <div class="dropdown__divider"></div>
          <a href="pages/date-diff" data-icon="date-diff">Date Difference</a>
          <a href="pages/age" data-icon="age">Age Calculator</a>
          <div class="dropdown__divider"></div>
          <a href="pages/tts" data-icon="tts">Text to Speech</a>
          <a href="pages/word-count" data-icon="word-count">Word Counter</a>
          <a href="pages/base-convert" data-icon="base-convert">Base Converter</a>
          <a href="pages/color-convert" data-icon="color-convert">Color Converter</a>
        </div></div>
      </li>
    </ul>
    <button class="theme-toggle" onclick="cwToggle()" aria-label="Toggle theme">
      <span class="theme-toggle__icon">☀️</span>
      <span class="theme-toggle__label">Light</span>
    </button>
    <button class="hamburger" aria-label="Menu">
      <span></span><span></span><span></span>
    </button>
  </div>
</nav>
