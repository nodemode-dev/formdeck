package ai.nodemode.formdeck

import android.app.Application

class FormdeckApp : Application() {
    val engine: Engine by lazy { Engine(this) }
}
